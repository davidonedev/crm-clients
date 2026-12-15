import Link from 'next/link';
import { LeadActions } from '@/components/lead-actions';
import { LeadFilterBar } from '@/components/leads/filters';
import { PageHeader } from '@/components/page-header';
import { StageBadge } from '@/components/stage-badge';
import { Badge } from '@/components/ui/badge';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { prisma } from '@/db/client';
import { formatDate, formatPhone, pluralize } from '@/lib/format';
import { filtersToQuery, hasActiveFilters, parseLeadFilters } from '@/lib/lead-filters';
import { getFilterOptions, searchLeads } from '@/server/leads/list';
import { getAppSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseLeadFilters(await searchParams);
  const [{ leads, total, page, pageCount }, options, { prospectStatuses }] = await Promise.all([
    searchLeads(prisma, filters),
    getFilterOptions(prisma),
    getAppSettings(prisma),
  ]);
  const pageHref = (target: number) =>
    `/leads?${filtersToQuery(filters, { pagina: String(target) })}`;

  return (
    <>
      <PageHeader
        title="Leads"
        description={`${pluralize(total, 'lead', 'leads')}${hasActiveFilters(filters) ? ' com os filtros aplicados' : ' na base'}. Ordenados pelo score.`}
      />
      <LeadFilterBar filters={filters} options={options} statuses={prospectStatuses} />
      {leads.length === 0 ? (
        <p className="border-border bg-surface text-muted-foreground rounded-xl border border-dashed px-6 py-12 text-center text-sm">
          Nenhum lead encontrado.
        </p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Negócio</Th>
              <Th>Cidade</Th>
              <Th>Etapa</Th>
              <Th className="text-right">Score</Th>
              <Th>Último contato</Th>
              <Th>Contato</Th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => {
              const phone = lead.identifiers[0]?.valueNormalized;
              return (
                <Tr key={lead.id}>
                  <Td>
                    <Link
                      href={`/leads/${lead.id}`}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {lead.name}
                    </Link>
                    <div className="text-muted-foreground text-xs">
                      {lead.category}
                      {phone && ` · ${formatPhone(phone)}`}
                    </div>
                    {lead.tags.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {lead.tags.map(({ tag }) => (
                          <Badge key={tag.name}>{tag.name}</Badge>
                        ))}
                      </div>
                    )}
                  </Td>
                  <Td>
                    {lead.city}
                    {lead.state && <span className="text-muted-foreground"> / {lead.state}</span>}
                  </Td>
                  <Td>
                    <StageBadge stage={lead.stage} />
                  </Td>
                  <Td className="tabular text-right font-medium">{lead.score}</Td>
                  <Td className="tabular text-muted-foreground">
                    {formatDate(lead.lastContactedAt)}
                  </Td>
                  <Td>
                    {lead.doNotContact ? (
                      <span className="text-xs text-red-600 dark:text-red-400">Bloqueado</span>
                    ) : (
                      <LeadActions phone={phone} name={lead.name} />
                    )}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      )}
      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="tabular text-muted-foreground">
            Página {page} de {pageCount}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={pageHref(page - 1)}
                className="border-border rounded-lg border px-3 py-1.5"
              >
                Anterior
              </Link>
            )}
            {page < pageCount && (
              <Link
                href={pageHref(page + 1)}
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
