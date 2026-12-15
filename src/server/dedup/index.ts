import type { PrismaClient } from '@/generated/prisma/client';
import { findExactMatches } from './exact';
import { prepareRows } from './plan';
import { findSimilarMatches } from './similar';
import { getSimilarityThreshold } from './threshold';
import type { DedupResult, DedupRow } from './types';

export * from './types';
export { prepareRows } from './plan';
export { isAlreadyProspected } from './prospected';
export { loadLeadSummaries, type LeadMatchSummary } from './summary';
export { getSimilarityThreshold } from './threshold';

export interface CheckOptions {
  /** Limiar de similaridade de nomes; sem valor, lê de Configurações (padrão 0,6). */
  threshold?: number;
}

/**
 * Classifica um lote de linhas: INVALID, IN_FILE_DUPLICATE, EXISTING, POSSIBLE_DUPLICATE ou NEW.
 * Faz poucas consultas por lote (chaves exatas, similaridade e o limiar), independentemente do número de linhas.
 * Serve também para o cadastro manual: basta passar uma linha.
 */
export async function checkRows(
  db: PrismaClient,
  rows: DedupRow[],
  options: CheckOptions = {},
): Promise<DedupResult[]> {
  const { settled, candidates } = prepareRows(rows);
  const exact = await findExactMatches(db, candidates);
  const threshold = options.threshold ?? (await getSimilarityThreshold(db));
  const similar = await findSimilarMatches(db, exact.remaining, threshold);
  const fresh = similar.remaining.map((row): DedupResult => ({
    rowNumber: row.rowNumber,
    matchStatus: 'NEW',
  }));

  return [...settled, ...exact.matched, ...similar.matched, ...fresh].sort(
    (a, b) => a.rowNumber - b.rowNumber,
  );
}
