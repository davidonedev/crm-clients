import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { Card } from '@/components/ui/field';
import { prisma } from '@/db/client';
import {
  formatPercent,
  parsePeriod,
  percent,
  PERIODS,
  periodStart,
  type PeriodKey,
} from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import { getDashboard, type BreakdownRow } from '@/server/dashboard';

export const dynamic = 'force-dynamic';

function Breakdown({ title, rows }: { title: string; rows: BreakdownRow[] }) {
  return (
    <section aria-labelledby={`h-${title}`} className="mb-8">
      <h2 id={`h-${title}`} className="mb-2 text-sm font-semibold">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">Sem dados no período.</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>{title.replace('Por ', '')}</Th>
              <Th className="text-right">Importados</Th>
              <Th className="text-right">Contatados</Th>
              <Th className="text-right">Respostas</Th>
              <Th className="text-right">Taxa</Th>
              <Th className="text-right">Propostas</Th>
              <Th className="text-right">Ganhos</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Tr key={row.label}>
                <Td className="font-medium">{row.label}</Td>
                <Td className="tabular text-right">{row.imported}</Td>
                <Td className="tabular text-right">{row.contacted}</Td>
                <Td className="tabular text-right">{row.replied}</Td>
                <Td className="tabular text-right">
                  {formatPercent(percent(row.replied, row.contacted))}
                </Td>
                <Td className="tabular text-right">{row.proposals}</Td>
                <Td className="tabular text-right">{row.won}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}

export default async function PainelPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const period = parsePeriod((await searchParams).periodo);
  const { totals, byCity, byCategory } = await getDashboard(prisma, periodStart(period));

  const cards: [string, string | number, string?][] = [
    ['Importados', totals.imported],
    ['Contatados', totals.contacted],
    [
      'Taxa de resposta',
      formatPercent(percent(totals.replied, totals.contacted)),
      `${totals.replied} responderam`,
    ],
    ['Propostas', totals.proposals],
    ['Ganhos', totals.won],
  ];

  return (
    <>
      <PageHeader
        title="Painel"
        description={`${period === 'tudo' ? 'Resultados de todo o período' : `Resultados dos últimos ${PERIODS[period].label}`}. Cada número conta leads, não tentativas.`}
        actions={
          <nav aria-label="Período" className="flex gap-1.5">
            {(Object.keys(PERIODS) as PeriodKey[]).map((key) => (
              <Link
                key={key}
                href={`/painel?periodo=${key}`}
                aria-current={key === period ? 'page' : undefined}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-medium transition-[background-color,color] duration-150',
                  key === period
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground [@media(hover:hover)]:hover:text-foreground',
                )}
              >
                {PERIODS[key].label}
              </Link>
            ))}
          </nav>
        }
      />
      <div data-testid="totals" className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map(([label, value, hint]) => (
          <Card key={label} className="p-4">
            <p className="text-muted-foreground text-xs font-medium">{label}</p>
            <p className="tabular mt-1 text-2xl font-semibold">{value}</p>
            {hint && <p className="text-muted-foreground tabular mt-0.5 text-xs">{hint}</p>}
          </Card>
        ))}
      </div>
      {totals.imported + totals.contacted === 0 && (
        <p className="text-muted-foreground mb-6 text-sm">
          Nada registrado neste período ainda. Importe uma planilha e registre tentativas para ver
          os números.
        </p>
      )}
      <Breakdown title="Por cidade" rows={byCity} />
      <Breakdown title="Por categoria" rows={byCategory} />
    </>
  );
}
