import type { PrismaClient } from '@/generated/prisma/client';
import type { DedupResult, DedupRow } from './types';

interface SimilarRow {
  rowNumber: number;
  leadId: string;
  score: number;
}

/**
 * Regra 5: nome parecido (pg_trgm) na mesma cidade. Uma única consulta para todas as linhas.
 * O `%` usa o índice GIN com o limiar definido na transação; o melhor candidato de cada linha vence.
 * Linhas sem cidade não entram, para não gerar falsos positivos entre cidades diferentes.
 */
export async function findSimilarMatches(
  db: PrismaClient,
  rows: DedupRow[],
  threshold: number,
): Promise<{ matched: DedupResult[]; remaining: DedupRow[] }> {
  const searchable = rows.filter((row) => row.name && row.cityKey);
  if (searchable.length === 0) return { matched: [], remaining: rows };

  const rowNumbers = searchable.map((row) => row.rowNumber);
  const names = searchable.map((row) => row.name as string);
  const cities = searchable.map((row) => row.cityKey as string);

  const found = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('pg_trgm.similarity_threshold', ${String(threshold)}, true)`;
    return tx.$queryRaw<SimilarRow[]>`
      SELECT i.idx AS "rowNumber", m.id AS "leadId", m.score AS "score"
      FROM unnest(${rowNumbers}::int[], ${names}::text[], ${cities}::text[]) AS i(idx, name, city)
      CROSS JOIN LATERAL (
        SELECT l.id, similarity(l."nameNormalized", i.name)::float8 AS score
        FROM leads l
        WHERE l."nameNormalized" % i.name
          AND lower(unaccent(l.city)) = i.city
        ORDER BY score DESC, l.id
        LIMIT 1
      ) m
      WHERE m.score >= ${threshold}::float8`;
  });

  const byRow = new Map(found.map((item) => [item.rowNumber, item]));
  const matched: DedupResult[] = [];
  const remaining: DedupRow[] = [];
  for (const row of rows) {
    const hit = byRow.get(row.rowNumber);
    if (!hit) {
      remaining.push(row);
      continue;
    }
    matched.push({
      rowNumber: row.rowNumber,
      matchStatus: 'POSSIBLE_DUPLICATE',
      matchedLeadId: hit.leadId,
      matchRule: 'NAME_SIMILARITY',
      matchScore: hit.score,
    });
  }
  return { matched, remaining };
}
