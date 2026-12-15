import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/db/client';
import { PageHeader } from '@/components/page-header';
import { ConfirmButton, UndoButton } from '@/components/import/batch-actions';
import { ReviewTable } from '@/components/import/review-table';
import { summaryLine } from '@/lib/import-summary';
import { Card } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { getReviewPage, REVIEW_TABS, TAB_LABEL, tabSchema } from '@/server/import/review';

export const dynamic = 'force-dynamic';

const TITLE = {
  MAPPING: 'Mapeamento',
  REVIEWING: 'Revisão da importação',
  COMMITTED: 'Importação concluída',
  UNDONE: 'Importação desfeita',
} as const;

type SearchParams = Promise<{ aba?: string; pagina?: string }>;

export default async function RevisaoPage({
  params,
  searchParams,
}: {
  params: Promise<{ batchId: string }>;
  searchParams: SearchParams;
}) {
  const { batchId } = await params;
  const query = await searchParams;
  const batch = await prisma.importBatch.findUnique({ where: { id: batchId } });
  if (!batch) notFound();
  if (batch.status === 'MAPPING') redirect(`/importar/${batchId}/mapeamento`);

  const parsedTab = tabSchema.safeParse(query.aba);
  const tab = parsedTab.success ? parsedTab.data : 'novos';
  const review = await getReviewPage(prisma, batchId, tab, Number(query.pagina) || 1);
  const editable = batch.status === 'REVIEWING';
  const href = (aba: string, pagina = 1) =>
    `/importar/${batchId}/revisao?aba=${aba}&pagina=${pagina}`;

  const { plan } = review;
  const planLines: [string, number][] = [
    ['Importar', plan.import],
    ['Mesclar', plan.merge],
    ['Reativar', plan.reactivate],
    ['Ignorar', plan.skip],
  ];

  return (
    <>
      <PageHeader
        title={TITLE[batch.status]}
        description={`${batch.fileName} · ${batch.totalRows} linhas.${editable ? ' Nada foi gravado ainda: confira o que já existe e decida.' : ''}`}
        actions={
          editable ? (
            <ConfirmButton batchId={batchId} pending={plan.pending} />
          ) : batch.status === 'COMMITTED' ? (
            <UndoButton batchId={batchId} removable={batch.createdCount} />
          ) : undefined
        }
      />

      <p data-testid="summary" className="mb-3 text-sm font-medium">
        {summaryLine({
          totalRows: batch.totalRows,
          newCount: batch.newCount,
          prospected: review.tabCounts.prospectados,
          neverContacted: review.tabCounts.nunca,
          possibleDup: batch.possibleDupCount,
          invalid: batch.invalidCount,
          inFileDup: batch.inFileDupCount,
        })}
      </p>
      {batch.status === 'COMMITTED' && (
        <p data-testid="result" className="text-muted-foreground mb-4 text-sm">
          Gravado: {batch.createdCount} criados · {batch.mergedCount} mesclados ·{' '}
          {batch.reactivatedCount} reativados.
        </p>
      )}
      {batch.status === 'UNDONE' && (
        <p className="text-muted-foreground mb-4 text-sm">
          Lote desfeito: os leads criados por ele (sem contato) foram removidos.
        </p>
      )}

      {editable && (
        <Card className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
          {planLines.map(([label, count]) => (
            <div key={label} className="text-sm">
              <span className="tabular text-lg font-semibold">{count}</span>{' '}
              <span className="text-muted-foreground">{label}</span>
            </div>
          ))}
          {plan.pending > 0 && (
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
              {plan.pending} possíveis duplicados aguardam a sua decisão.
            </p>
          )}
        </Card>
      )}

      <nav aria-label="Filtros da revisão" className="mb-4 flex flex-wrap gap-1.5">
        {REVIEW_TABS.map((t) => (
          <Link
            key={t}
            href={href(t)}
            aria-current={t === tab ? 'page' : undefined}
            className={cn(
              'rounded-lg px-3 py-1.5 text-sm font-medium transition-[background-color,color] duration-150',
              t === tab
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground [@media(hover:hover)]:hover:text-foreground',
            )}
          >
            {TAB_LABEL[t]} <span className="tabular opacity-70">{review.tabCounts[t]}</span>
          </Link>
        ))}
      </nav>

      <ReviewTable
        key={`${tab}-${review.page}`}
        batchId={batchId}
        tab={tab}
        rows={review.rows}
        total={review.total}
        editable={editable}
      />

      {review.pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="tabular text-muted-foreground">
            Página {review.page} de {review.pageCount}
          </span>
          <div className="flex gap-2">
            {review.page > 1 && (
              <Link
                href={href(tab, review.page - 1)}
                className="border-border rounded-lg border px-3 py-1.5"
              >
                Anterior
              </Link>
            )}
            {review.page < review.pageCount && (
              <Link
                href={href(tab, review.page + 1)}
                className="border-border rounded-lg border px-3 py-1.5"
              >
                Próxima
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
