import Link from 'next/link';
import { LeadActions } from '@/components/lead-actions';
import { LeadFilterBar } from '@/components/leads/filters';
import { CommentBox, StatusSelect } from '@/components/leads/prospect-fields';
import { PageHeader } from '@/components/page-header';
import { StageBadge } from '@/components/stage-badge';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { prisma } from '@/db/client';
import { formatDate, formatPhone, pluralize } from '@/lib/format';
import { filtersToQuery, hasActiveFilters, parseLeadFilters } from '@/lib/lead-filters';
import { getFilterOptions, searchSheet } from '@/server/leads/list';
import { getAppSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

const unique = (values: string[]): string[] => [...new Set(values)];

export default async function PlanilhaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = parseLeadFilters(await searchParams);
  const [{ leads, total, page, pageCount }, options, { prospectStatuses }] = await Promise.all([
    searchSheet(prisma, filters),
    getFilterOptions(prisma),
    getAppSettings(prisma),
  ]);
  const pageHref = (target: number) =>
    `/planilha?${filtersToQuery(filters, { pagina: String(target) })}`;

  return (
    <>
      <PageHeader
        title="Planilha de prospecção"
        description={`${pluralize(total, 'lead', 'leads')}${hasActiveFilters(filters) ? ' com os filtros aplicados' : ' na base'}. Escolha o status e anote o comentário: tudo é salvo na hora.`}
      />
      <LeadFilterBar
        filters={filters}
        options={options}
        statuses={prospectStatuses}
        basePath="/planilha"
      />
      {leads.length === 0 ? (
        <p className="border-border bg-surface text-muted-foreground rounded-xl border border-dashed px-6 py-12 text-center text-sm">
          Nenhum lead encontrado.
        </p>
      ) : (
        <Table className="min-w-[110rem]">
          <thead>
            <tr>
              <Th className="bg-surface sticky left-0 z-10">Negócio</Th>
              <Th>Status</Th>
              <Th>Comentário</Th>
              <Th>Etapa</Th>
              <Th className="text-right">Score</Th>
              <Th>Categoria</Th>
              <Th>Cidade</Th>
              <Th>Telefone</Th>
              <Th>E-mail</Th>
              <Th>Instagram</Th>
              <Th>Site</Th>
              <Th className="text-right">Nota</Th>
              <Th>Endereço</Th>
              <Th>Maps</Th>
              <Th>Último contato</Th>
              <Th>Follow-up</Th>
              <Th>Contato</Th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => {
              const blocked = lead.doNotContact;
              const phones = unique(
                lead.identifiers
                  .filter((i) => i.type === 'PHONE' || i.type === 'WHATSAPP')
                  .map((i) => i.valueNormalized),
              );
              const emails = lead.identifiers
                .filter((i) => i.type === 'EMAIL')
                .map((i) => i.valueNormalized);
              const whatsapp = lead.identifiers.find((i) => i.type === 'WHATSAPP')?.valueNormalized;
              const hidden = <span className="text-muted-foreground">—</span>;
              return (
                <Tr key={lead.id} className="align-top">
                  <Td className="bg-surface sticky left-0 z-10 max-w-64 font-medium">
                    <Link href={`/leads/${lead.id}`} className="underline-offset-2 hover:underline">
                      {lead.name}
                    </Link>
                  </Td>
                  <Td>
                    <StatusSelect
                      leadId={lead.id}
                      name={lead.name}
                      status={lead.prospectStatus}
                      statuses={prospectStatuses}
                    />
                  </Td>
                  <Td>
                    <CommentBox leadId={lead.id} name={lead.name} comment={lead.comment} />
                  </Td>
                  <Td>
                    <StageBadge stage={lead.stage} />
                  </Td>
                  <Td className="tabular text-right font-medium">{lead.score}</Td>
                  <Td>{lead.category ?? hidden}</Td>
                  <Td className="whitespace-nowrap">
                    {lead.city ?? hidden}
                    {lead.state && <span className="text-muted-foreground"> / {lead.state}</span>}
                  </Td>
                  <Td className="tabular whitespace-nowrap">
                    {blocked ? (
                      <span className="text-xs text-red-600 dark:text-red-400">Bloqueado</span>
                    ) : phones.length > 0 ? (
                      phones.map((phone) => <div key={phone}>{formatPhone(phone)}</div>)
                    ) : (
                      hidden
                    )}
                  </Td>
                  <Td>{!blocked && emails.length > 0 ? emails.join(', ') : hidden}</Td>
                  <Td>{!blocked && lead.instagram ? `@${lead.instagram}` : hidden}</Td>
                  <Td>{lead.hasWebsite ? 'Tem site' : 'Sem site'}</Td>
                  <Td className="tabular text-right whitespace-nowrap">
                    {lead.rating !== null ? (
                      <>
                        {lead.rating.toString().replace('.', ',')}
                        <span className="text-muted-foreground"> ({lead.reviewsCount ?? 0})</span>
                      </>
                    ) : (
                      hidden
                    )}
                  </Td>
                  <Td className="max-w-64 min-w-48">{lead.address ?? hidden}</Td>
                  <Td>
                    {lead.mapsUrl ? (
                      <a
                        href={lead.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline-offset-2 hover:underline"
                      >
                        Abrir
                      </a>
                    ) : (
                      hidden
                    )}
                  </Td>
                  <Td className="tabular whitespace-nowrap">{formatDate(lead.lastContactedAt)}</Td>
                  <Td className="tabular whitespace-nowrap">{formatDate(lead.nextFollowUpAt)}</Td>
                  <Td>
                    {blocked ? (
                      hidden
                    ) : (
                      <LeadActions phone={whatsapp ?? phones[0]} name={lead.name} />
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
