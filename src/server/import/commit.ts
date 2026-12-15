import { randomUUID } from 'node:crypto';
import type { IdentifierType, Prisma, PrismaClient } from '@/generated/prisma/client';
import { validMapsUrl } from '@/lib/maps';
import { phoneKind } from '@/lib/normalize';
import { calculateScore } from '@/lib/score';
import { isTargetCategory } from '@/lib/score/target';
import { getTargetKeys } from '@/server/settings';
import { isDecisionAllowed } from './decisions';
import { UserError } from './errors';
import { normalizedRowSchema, type NormalizedRow } from './normalize-row';

type Tx = Prisma.TransactionClient;
const CHUNK = 500;

export interface CommitResult {
  created: number;
  merged: number;
  reactivated: number;
  /** Linhas cuja decisão não era mais permitida na hora de gravar (ex.: lead virou "Não contatar"). */
  blocked: number;
}

export interface UndoResult {
  removed: number;
  /** Leads criados pelo lote que já têm interações e por isso foram mantidos. */
  kept: number;
}

interface Identifier {
  type: IdentifierType;
  valueNormalized: string;
  rawValue: string | null;
}

/** Chaves do lead: telefone (e WhatsApp, se for celular), place_id, CNPJ, Instagram e e-mail. */
export function identifiersOf(row: NormalizedRow): Identifier[] {
  const list: Identifier[] = [];
  for (const phone of row.phones) {
    list.push({ type: 'PHONE', valueNormalized: phone, rawValue: row.rawPhone });
    if (phoneKind(phone) === 'mobile')
      list.push({ type: 'WHATSAPP', valueNormalized: phone, rawValue: row.rawPhone });
  }
  if (row.placeId)
    list.push({ type: 'PLACE_ID', valueNormalized: row.placeId, rawValue: row.mapsUrl });
  if (row.cnpj) list.push({ type: 'CNPJ', valueNormalized: row.cnpj, rawValue: row.cnpj });
  if (row.instagram)
    list.push({ type: 'INSTAGRAM', valueNormalized: row.instagram, rawValue: row.instagram });
  if (row.email) list.push({ type: 'EMAIL', valueNormalized: row.email, rawValue: row.email });
  return list;
}

function scoreOf(row: NormalizedRow, targets: Set<string>): number {
  return calculateScore({
    hasWebsite: row.hasWebsite,
    hasWhatsappOrMobile: row.phones.some((phone) => phoneKind(phone) === 'mobile'),
    rating: row.rating,
    reviewsCount: row.reviewsCount,
    isTargetCategory: isTargetCategory(row.category, targets),
    hasInstagram: row.instagram !== null,
    doNotContact: false,
  });
}

async function createLeads(
  tx: Tx,
  batch: { id: string; createdById: string },
  rows: { data: NormalizedRow }[],
  targets: Set<string>,
): Promise<void> {
  const prepared = rows.map(({ data }) => ({ id: randomUUID(), data }));
  await tx.lead.createMany({
    data: prepared.map(({ id, data }) => ({
      id,
      name: data.name,
      nameNormalized: data.nameNormalized,
      category: data.category,
      city: data.city,
      state: data.state,
      address: data.address,
      mapsUrl: validMapsUrl(data.mapsUrl),
      rating: data.rating,
      reviewsCount: data.reviewsCount,
      hasWebsite: data.hasWebsite,
      instagram: data.instagram,
      score: scoreOf(data, targets),
      ownerId: batch.createdById,
      importBatchId: batch.id,
    })),
  });
  await tx.leadIdentifier.createMany({
    data: prepared.flatMap(({ id, data }) =>
      identifiersOf(data).map((identifier) => ({ leadId: id, ...identifier })),
    ),
    skipDuplicates: true,
  });
  await tx.leadSource.createMany({
    data: prepared.map(({ id }) => ({ leadId: id, batchId: batch.id })),
  });
}

/** Preenche só o que está vazio no lead existente e acrescenta chaves novas. */
async function mergeInto(
  tx: Tx,
  batch: { id: string },
  leadId: string,
  data: NormalizedRow,
  reactivateBy: string | null,
  targets: Set<string>,
): Promise<void> {
  const lead = await tx.lead.findUniqueOrThrow({ where: { id: leadId } });
  const fill = <T>(current: T | null, incoming: T | null): T | null =>
    current === null || current === '' ? incoming : current;
  const instagram = fill(lead.instagram, data.instagram);
  const merged = {
    category: fill(lead.category, data.category),
    city: fill(lead.city, data.city),
    state: fill(lead.state, data.state),
    address: fill(lead.address, data.address),
    mapsUrl: fill(lead.mapsUrl, validMapsUrl(data.mapsUrl)),
    rating: fill(lead.rating, data.rating),
    reviewsCount: fill(lead.reviewsCount, data.reviewsCount),
    instagram,
  };

  const hasPhone =
    data.phones.length > 0 ||
    (await tx.leadIdentifier.count({ where: { leadId, type: { in: ['PHONE', 'WHATSAPP'] } } })) > 0;
  const reactivating = reactivateBy !== null;
  await tx.lead.update({
    where: { id: leadId },
    data: {
      ...merged,
      score: calculateScore({
        hasWebsite: lead.hasWebsite,
        hasWhatsappOrMobile: hasPhone,
        rating: merged.rating,
        reviewsCount: merged.reviewsCount,
        isTargetCategory: isTargetCategory(merged.category, targets),
        hasInstagram: instagram !== null,
        doNotContact: lead.doNotContact,
      }),
      ...(reactivating ? { stage: 'NEW', lostReason: null, nextFollowUpAt: null } : {}),
    },
  });
  await tx.leadIdentifier.createMany({
    data: identifiersOf(data).map((identifier) => ({ leadId, ...identifier })),
    skipDuplicates: true,
  });
  await tx.leadSource.createMany({ data: [{ leadId, batchId: batch.id }], skipDuplicates: true });
  if (reactivating) {
    await tx.stageHistory.create({
      data: { leadId, fromStage: lead.stage, toStage: 'NEW', userId: reactivateBy },
    });
  }
}

/**
 * Grava a importação numa única transação: cria leads, mescla, reativa, registra a origem (LeadSource)
 * e fecha os contadores. Revalida cada decisão: lead "Não contatar" nunca é tocado.
 */
export async function commitBatch(db: PrismaClient, batchId: string): Promise<CommitResult> {
  const batch = await db.importBatch.findUnique({ where: { id: batchId } });
  if (!batch) throw new UserError('Importação não encontrada.');
  if (batch.status !== 'REVIEWING')
    throw new UserError('Esta importação já foi confirmada ou desfeita.');

  const pending = await db.importRow.count({
    where: { batchId, matchStatus: 'POSSIBLE_DUPLICATE', decision: null },
  });
  if (pending > 0) {
    throw new UserError(
      `Ainda há ${pending} ${pending === 1 ? 'possível duplicado' : 'possíveis duplicados'} sem decisão.`,
    );
  }

  const targets = await getTargetKeys(db);
  return db.$transaction(
    async (tx) => {
      const result: CommitResult = { created: 0, merged: 0, reactivated: 0, blocked: 0 };
      const rows = await tx.importRow.findMany({
        where: { batchId, decision: { in: ['IMPORT', 'IMPORT_AS_NEW', 'MERGE', 'REACTIVATE'] } },
        orderBy: { rowNumber: 'asc' },
        include: { matchedLead: { select: { id: true, stage: true, doNotContact: true } } },
      });

      const toCreate: { data: NormalizedRow }[] = [];
      for (const row of rows) {
        const data = normalizedRowSchema.parse(row.normalized);
        const decision = row.decision!;
        if (!isDecisionAllowed({ matchStatus: row.matchStatus, lead: row.matchedLead }, decision)) {
          result.blocked++;
          continue;
        }
        if (decision === 'IMPORT' || decision === 'IMPORT_AS_NEW') {
          toCreate.push({ data });
        } else if (row.matchedLead) {
          const reactivate = decision === 'REACTIVATE';
          await mergeInto(
            tx,
            batch,
            row.matchedLead.id,
            data,
            reactivate ? batch.createdById : null,
            targets,
          );
          if (reactivate) result.reactivated++;
          else result.merged++;
        }
      }
      for (let start = 0; start < toCreate.length; start += CHUNK) {
        await createLeads(tx, batch, toCreate.slice(start, start + CHUNK), targets);
      }
      result.created = toCreate.length;

      await tx.importBatch.update({
        where: { id: batchId },
        data: {
          status: 'COMMITTED',
          committedAt: new Date(),
          createdCount: result.created,
          mergedCount: result.merged,
          reactivatedCount: result.reactivated,
        },
      });
      return result;
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
}

/**
 * Desfaz o lote: remove só os leads que ele criou e que ainda não têm interações.
 * Leads mesclados ou reativados e leads já trabalhados permanecem.
 */
export async function undoBatch(db: PrismaClient, batchId: string): Promise<UndoResult> {
  const batch = await db.importBatch.findUnique({
    where: { id: batchId },
    select: { status: true },
  });
  if (!batch) throw new UserError('Importação não encontrada.');
  if (batch.status !== 'COMMITTED')
    throw new UserError('Só é possível desfazer uma importação já confirmada.');

  return db.$transaction(async (tx) => {
    const created = await tx.lead.findMany({
      where: { importBatchId: batchId },
      select: { id: true, _count: { select: { interactions: true } } },
    });
    const removable = created
      .filter((lead) => lead._count.interactions === 0)
      .map((lead) => lead.id);
    // Chaves, origens, histórico e tags saem em cascata junto com o lead.
    await tx.lead.deleteMany({ where: { id: { in: removable } } });
    await tx.leadSource.deleteMany({ where: { batchId } });
    await tx.importBatch.update({ where: { id: batchId }, data: { status: 'UNDONE' } });
    return { removed: removable.length, kept: created.length - removable.length };
  });
}
