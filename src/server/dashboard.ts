import { Prisma, type PrismaClient } from '@/generated/prisma/client';
import type { Funnel } from '@/lib/dashboard';

export interface BreakdownRow extends Funnel {
  label: string;
}

export type Dimension = 'city' | 'category';

const NO_INFO = 'Sem informação';

type RawRow = Funnel & { label: string };

/**
 * Funil do período, por cidade ou categoria. Cada métrica conta leads distintos:
 * importados = criados no período; contatados/respostas = com tentativa registrada no período
 * (resposta = respondeu ou demonstrou interesse); propostas/ganhos = entraram na etapa no período.
 * Um lead tem uma só cidade/categoria, então a soma das linhas é o total geral.
 */
async function breakdown(
  db: PrismaClient,
  dimension: Dimension,
  since: Date | null,
): Promise<BreakdownRow[]> {
  const column = Prisma.raw(dimension === 'city' ? 'l."city"' : 'l."category"');
  const rows = await db.$queryRaw<RawRow[]>(Prisma.sql`
    WITH imp AS (
      SELECT id FROM leads WHERE (${since}::timestamptz IS NULL OR "createdAt" >= ${since}::timestamptz)
    ), con AS (
      SELECT DISTINCT "leadId" AS id FROM interactions
      WHERE (${since}::timestamptz IS NULL OR "createdAt" >= ${since}::timestamptz)
    ), rep AS (
      SELECT DISTINCT "leadId" AS id FROM interactions
      WHERE outcome IN ('REPLIED', 'INTERESTED')
        AND (${since}::timestamptz IS NULL OR "createdAt" >= ${since}::timestamptz)
    ), prop AS (
      SELECT DISTINCT "leadId" AS id FROM stage_history
      WHERE "toStage" = 'PROPOSAL_SENT'
        AND (${since}::timestamptz IS NULL OR "createdAt" >= ${since}::timestamptz)
    ), won AS (
      SELECT DISTINCT "leadId" AS id FROM stage_history
      WHERE "toStage" = 'WON'
        AND (${since}::timestamptz IS NULL OR "createdAt" >= ${since}::timestamptz)
    )
    SELECT
      COALESCE(${column}, ${NO_INFO}) AS label,
      COUNT(*) FILTER (WHERE l.id IN (SELECT id FROM imp))::int AS imported,
      COUNT(*) FILTER (WHERE l.id IN (SELECT id FROM con))::int AS contacted,
      COUNT(*) FILTER (WHERE l.id IN (SELECT id FROM rep))::int AS replied,
      COUNT(*) FILTER (WHERE l.id IN (SELECT id FROM prop))::int AS proposals,
      COUNT(*) FILTER (WHERE l.id IN (SELECT id FROM won))::int AS won
    FROM leads l
    WHERE l.id IN (SELECT id FROM imp UNION SELECT id FROM con UNION SELECT id FROM rep
                   UNION SELECT id FROM prop UNION SELECT id FROM won)
    GROUP BY 1
    ORDER BY contacted DESC, imported DESC, label ASC
  `);
  return rows;
}

const sum = (rows: Funnel[]): Funnel =>
  rows.reduce<Funnel>(
    (total, row) => ({
      imported: total.imported + row.imported,
      contacted: total.contacted + row.contacted,
      replied: total.replied + row.replied,
      proposals: total.proposals + row.proposals,
      won: total.won + row.won,
    }),
    { imported: 0, contacted: 0, replied: 0, proposals: 0, won: 0 },
  );

export async function getDashboard(db: PrismaClient, since: Date | null) {
  const [byCity, byCategory] = await Promise.all([
    breakdown(db, 'city', since),
    breakdown(db, 'category', since),
  ]);
  return { totals: sum(byCity), byCity: byCity.slice(0, 10), byCategory: byCategory.slice(0, 10) };
}
