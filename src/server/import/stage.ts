import { z } from 'zod';
import {
  Prisma,
  type Decision,
  type MatchStatus,
  type PrismaClient,
} from '@/generated/prisma/client';
import { checkRows, prepareRows, type DedupResult } from '@/server/dedup';
import { findBlockedRows } from '@/server/lgpd/blocklist';
import { UserError } from './errors';
import { columnMapSchema, validateMapping, type ColumnMap } from './mapping';
import { normalizedRowSchema, normalizeImportRow, toDedupRow } from './normalize-row';
import type { ParsedSheet } from './parse';

export const CHUNK_SIZE = 500;
const INSERT_CHUNK = 1000;

const ERASED_REASON = 'Pedido de exclusão (LGPD): este contato não pode ser reimportado.';
const rawDataSchema = z.record(z.string(), z.string());
const storedHeadersSchema = z.array(z.string());

export interface Progress {
  processed: number;
  total: number;
  done: boolean;
}

/** Decisão padrão por situação. Possíveis duplicados ficam sem decisão: exigem escolha explícita. */
const DEFAULT_DECISION: Partial<Record<MatchStatus, Decision>> = {
  NEW: 'IMPORT',
  EXISTING: 'SKIP',
  INVALID: 'SKIP',
  IN_FILE_DUPLICATE: 'SKIP',
};

/** Passo 1: grava a planilha bruta no staging. O número da linha é o mesmo que o Excel mostra. */
export async function createBatch(
  db: PrismaClient,
  input: { fileName: string; sheet: ParsedSheet; createdById: string; source?: string },
): Promise<string> {
  const batch = await db.importBatch.create({
    data: {
      fileName: input.fileName,
      source: input.source ?? null,
      status: 'MAPPING',
      headers: input.sheet.headers,
      totalRows: input.sheet.rows.length,
      createdById: input.createdById,
    },
  });
  for (let start = 0; start < input.sheet.rows.length; start += INSERT_CHUNK) {
    await db.importRow.createMany({
      data: input.sheet.rows.slice(start, start + INSERT_CHUNK).map((rawData, i) => ({
        batchId: batch.id,
        rowNumber: start + i + 2,
        rawData,
      })),
    });
  }
  return batch.id;
}

async function loadBatch(db: PrismaClient, batchId: string) {
  const batch = await db.importBatch.findUnique({ where: { id: batchId } });
  if (!batch) throw new UserError('Importação não encontrada.');
  return batch;
}

/** Passo 2: valida e guarda o mapeamento de colunas (e, se pedido, salva como modelo). */
export async function saveMapping(
  db: PrismaClient,
  batchId: string,
  rawMap: unknown,
  options: { saveTemplateAs?: string } = {},
): Promise<void> {
  const batch = await loadBatch(db, batchId);
  if (batch.status !== 'MAPPING')
    throw new UserError('Esta importação já passou da etapa de mapeamento.');

  const parsed = columnMapSchema.safeParse(rawMap);
  if (!parsed.success) throw new UserError('Mapeamento inválido.');
  const map: ColumnMap = parsed.data;
  const headers = storedHeadersSchema.parse(batch.headers);
  const problem = validateMapping(map, headers);
  if (problem) throw new UserError(problem);

  const templateName = options.saveTemplateAs?.trim();
  const template = templateName
    ? await db.mappingTemplate.create({ data: { name: templateName, columnMap: map } })
    : null;
  await db.importBatch.update({
    where: { id: batchId },
    data: { columnMap: map, mappingTemplateId: template?.id ?? batch.mappingTemplateId },
  });
}

async function progressOf(db: PrismaClient, batchId: string): Promise<Progress> {
  const [total, pending] = await Promise.all([
    db.importRow.count({ where: { batchId } }),
    db.importRow.count({ where: { batchId, normalized: { equals: Prisma.DbNull } } }),
  ]);
  return { processed: total - pending, total, done: pending === 0 };
}

/**
 * Passo 3: normaliza e checa o próximo bloco de linhas (500 por vez).
 * Chame repetidamente até `done`; a última chamada finaliza o lote.
 */
export async function processNextChunk(
  db: PrismaClient,
  batchId: string,
  size = CHUNK_SIZE,
): Promise<Progress> {
  const batch = await loadBatch(db, batchId);
  if (batch.status !== 'MAPPING') return progressOf(db, batchId);
  const columnMapParsed = columnMapSchema.safeParse(batch.columnMap);
  if (!batch.columnMap || !columnMapParsed.success)
    throw new UserError('Defina o mapeamento de colunas primeiro.');
  const map: ColumnMap = columnMapParsed.data;

  const rows = await db.importRow.findMany({
    where: { batchId, normalized: { equals: Prisma.DbNull } },
    orderBy: { rowNumber: 'asc' },
    take: size,
    select: { id: true, rowNumber: true, rawData: true },
  });

  if (rows.length > 0) {
    const normalized = rows.map((row) => ({
      id: row.id,
      rowNumber: row.rowNumber,
      data: normalizeImportRow(rawDataSchema.parse(row.rawData), map),
    }));
    const dedupRows = normalized.map(({ rowNumber, data }) => toDedupRow(rowNumber, data));
    const results = await checkRows(db, dedupRows);
    const blocked = await findBlockedRows(db, dedupRows);
    const resultByRow = new Map(results.map((result) => [result.rowNumber, result]));

    await db.$transaction(
      normalized.map(({ id, rowNumber, data }) => {
        const result: DedupResult = blocked.has(rowNumber)
          ? { rowNumber, matchStatus: 'INVALID', invalidReason: ERASED_REASON }
          : resultByRow.get(rowNumber)!;
        return db.importRow.update({
          where: { id },
          data: {
            normalized: data,
            matchStatus: result.matchStatus,
            invalidReason: result.invalidReason ?? null,
            matchedLeadId: result.matchedLeadId ?? null,
            matchedRowNumber: result.matchedRowNumber ?? null,
            matchRule: result.matchRule ?? null,
            matchScore: result.matchScore ?? null,
          },
        });
      }),
    );
  }

  const progress = await progressOf(db, batchId);
  if (progress.done) await finalizeBatch(db, batchId);
  return progress;
}

/**
 * Passo 4: repetidos que cruzam blocos, decisões padrão e contadores.
 * Cada bloco só enxerga as próprias linhas, então a repetição entre blocos é resolvida aqui.
 */
export async function finalizeBatch(db: PrismaClient, batchId: string): Promise<void> {
  const rows = await db.importRow.findMany({
    where: { batchId },
    orderBy: { rowNumber: 'asc' },
    select: { id: true, rowNumber: true, normalized: true, matchStatus: true },
  });

  const dedupRows = rows.map((row) =>
    toDedupRow(row.rowNumber, normalizedRowSchema.parse(row.normalized)),
  );
  const { settled } = prepareRows(dedupRows);
  const statusByRow = new Map(rows.map((row) => [row.rowNumber, row]));
  const crossBlock = settled.filter(
    (result) =>
      result.matchStatus === 'IN_FILE_DUPLICATE' &&
      statusByRow.get(result.rowNumber)?.matchStatus !== 'IN_FILE_DUPLICATE',
  );
  if (crossBlock.length > 0) {
    await db.$transaction(
      crossBlock.map((result) =>
        db.importRow.update({
          where: { id: statusByRow.get(result.rowNumber)!.id },
          data: {
            matchStatus: 'IN_FILE_DUPLICATE',
            matchedLeadId: null,
            matchedRowNumber: result.matchedRowNumber ?? null,
            matchRule: result.matchRule ?? null,
            matchScore: null,
          },
        }),
      ),
    );
  }

  for (const [status, decision] of Object.entries(DEFAULT_DECISION) as [MatchStatus, Decision][]) {
    await db.importRow.updateMany({ where: { batchId, matchStatus: status }, data: { decision } });
  }

  const counts = await db.importRow.groupBy({
    by: ['matchStatus'],
    where: { batchId },
    _count: { _all: true },
  });
  const countOf = (status: MatchStatus) =>
    counts.find((c) => c.matchStatus === status)?._count._all ?? 0;
  await db.importBatch.update({
    where: { id: batchId },
    data: {
      status: 'REVIEWING',
      totalRows: rows.length,
      newCount: countOf('NEW'),
      existingCount: countOf('EXISTING'),
      possibleDupCount: countOf('POSSIBLE_DUPLICATE'),
      invalidCount: countOf('INVALID'),
      inFileDupCount: countOf('IN_FILE_DUPLICATE'),
    },
  });
}
