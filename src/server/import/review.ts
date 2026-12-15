import { z } from 'zod';
import type { Decision, Prisma, PrismaClient } from '@/generated/prisma/client';
import { loadLeadSummaries, type LeadMatchSummary } from '@/server/dedup';
import { allowedDecisions, summarizePlan, type PlanCounts } from './decisions';
import { UserError } from './errors';
import { normalizedRowSchema } from './normalize-row';

export const REVIEW_TABS = [
  'novos',
  'prospectados',
  'possiveis',
  'nunca',
  'invalidos',
  'repetidos',
] as const;
export type ReviewTab = (typeof REVIEW_TABS)[number];
export const PAGE_SIZE = 50;

export const TAB_LABEL: Record<ReviewTab, string> = {
  novos: 'Novos',
  prospectados: 'Já prospectados',
  possiveis: 'Possíveis duplicados',
  nunca: 'Já na base (nunca contatados)',
  invalidos: 'Inválidos',
  repetidos: 'Repetidos na planilha',
};

export const tabSchema = z.enum(REVIEW_TABS);

const PROSPECTED: Prisma.LeadWhereInput = {
  OR: [{ stage: { not: 'NEW' } }, { interactions: { some: {} } }],
};
const NEVER_CONTACTED: Prisma.LeadWhereInput = { stage: 'NEW', interactions: { none: {} } };

export function tabWhere(batchId: string, tab: ReviewTab): Prisma.ImportRowWhereInput {
  switch (tab) {
    case 'novos':
      return { batchId, matchStatus: 'NEW' };
    case 'prospectados':
      return { batchId, matchStatus: 'EXISTING', matchedLead: PROSPECTED };
    case 'nunca':
      return { batchId, matchStatus: 'EXISTING', matchedLead: NEVER_CONTACTED };
    case 'possiveis':
      return { batchId, matchStatus: 'POSSIBLE_DUPLICATE' };
    case 'invalidos':
      return { batchId, matchStatus: 'INVALID' };
    case 'repetidos':
      return { batchId, matchStatus: 'IN_FILE_DUPLICATE' };
  }
}

export interface ReviewRow {
  id: string;
  rowNumber: number;
  matchStatus: string;
  decision: Decision | null;
  invalidReason: string | null;
  matchRule: string | null;
  matchScore: number | null;
  matchedRowNumber: number | null;
  sheet: {
    name: string;
    phone: string | null;
    city: string | null;
    state: string | null;
    category: string | null;
  };
  lead: (Omit<LeadMatchSummary, 'lastContactedAt'> & { lastContactedAt: string | null }) | null;
  allowed: Decision[];
}

export interface ReviewPage {
  tabCounts: Record<ReviewTab, number>;
  plan: PlanCounts;
  rows: ReviewRow[];
  total: number;
  page: number;
  pageCount: number;
}

export async function getReviewPage(
  db: PrismaClient,
  batchId: string,
  tab: ReviewTab,
  page: number,
): Promise<ReviewPage> {
  const counts = await Promise.all(
    REVIEW_TABS.map((t) => db.importRow.count({ where: tabWhere(batchId, t) })),
  );
  const tabCounts = Object.fromEntries(REVIEW_TABS.map((t, i) => [t, counts[i]])) as Record<
    ReviewTab,
    number
  >;
  const total = tabCounts[tab];
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);

  const [rows, grouped] = await Promise.all([
    db.importRow.findMany({
      where: tabWhere(batchId, tab),
      orderBy: { rowNumber: 'asc' },
      skip: (current - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.importRow.groupBy({
      by: ['matchStatus', 'decision'],
      where: { batchId },
      _count: { _all: true },
    }),
  ]);

  const summaries = await loadLeadSummaries(
    db,
    rows.flatMap((row) => (row.matchedLeadId ? [row.matchedLeadId] : [])),
  );

  return {
    tabCounts,
    plan: summarizePlan(
      grouped.map((g) => ({
        matchStatus: g.matchStatus,
        decision: g.decision,
        count: g._count._all,
      })),
    ),
    total,
    page: current,
    pageCount,
    rows: rows.map((row): ReviewRow => {
      const normalized = normalizedRowSchema.safeParse(row.normalized);
      const data = normalized.success ? normalized.data : null;
      const lead = row.matchedLeadId ? (summaries.get(row.matchedLeadId) ?? null) : null;
      return {
        id: row.id,
        rowNumber: row.rowNumber,
        matchStatus: row.matchStatus,
        decision: row.decision,
        invalidReason: row.invalidReason,
        matchRule: row.matchRule,
        matchScore: row.matchScore,
        matchedRowNumber: row.matchedRowNumber,
        sheet: {
          name: data?.name ?? '',
          phone: data?.phones[0] ?? data?.rawPhone ?? null,
          city: data?.city ?? null,
          state: data?.state ?? null,
          category: data?.category ?? null,
        },
        lead: lead
          ? { ...lead, lastContactedAt: lead.lastContactedAt?.toISOString() ?? null }
          : null,
        allowed: allowedDecisions({ matchStatus: row.matchStatus, lead }),
      };
    }),
  };
}

async function requireReviewing(db: PrismaClient, batchId: string): Promise<void> {
  const batch = await db.importBatch.findUnique({
    where: { id: batchId },
    select: { status: true },
  });
  if (!batch) throw new UserError('Importação não encontrada.');
  if (batch.status !== 'REVIEWING')
    throw new UserError('Esta importação não está mais em revisão.');
}

export interface DecisionResult {
  updated: number;
  /** Linhas em que a decisão escolhida não é permitida (ex.: lead "Não contatar"). */
  skipped: number;
}

async function applyDecision(
  db: PrismaClient,
  where: Prisma.ImportRowWhereInput,
  decision: Decision,
): Promise<DecisionResult> {
  const rows = await db.importRow.findMany({
    where,
    select: {
      id: true,
      matchStatus: true,
      matchedLead: { select: { stage: true, doNotContact: true } },
    },
  });
  const allowedIds = rows
    .filter((row) =>
      allowedDecisions({ matchStatus: row.matchStatus, lead: row.matchedLead }).includes(decision),
    )
    .map((row) => row.id);
  if (allowedIds.length > 0) {
    await db.importRow.updateMany({ where: { id: { in: allowedIds } }, data: { decision } });
  }
  return { updated: allowedIds.length, skipped: rows.length - allowedIds.length };
}

/** Decisão para linhas escolhidas à mão. */
export async function setDecisionForRows(
  db: PrismaClient,
  batchId: string,
  rowIds: string[],
  decision: Decision,
): Promise<DecisionResult> {
  await requireReviewing(db, batchId);
  return applyDecision(db, { batchId, id: { in: rowIds } }, decision);
}

/** Decisão em massa para todas as linhas de uma aba. */
export async function setDecisionForTab(
  db: PrismaClient,
  batchId: string,
  tab: ReviewTab,
  decision: Decision,
): Promise<DecisionResult> {
  await requireReviewing(db, batchId);
  return applyDecision(db, tabWhere(batchId, tab), decision);
}
