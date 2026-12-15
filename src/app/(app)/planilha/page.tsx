import Link from 'next/link';
import { LeadFilterBar } from '@/components/leads/filters';
import { StatusSelect } from '@/components/leads/prospect-fields';
import { PageHeader } from '@/components/page-header';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { prisma } from '@/db/client';
import { formatPhone, pluralize } from '@/lib/format';
import { filtersToQuery, hasActiveFilters, parseLeadFilters } from '@/lib/lead-filters';
import { mapsLink } from '@/lib/maps';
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
        description={`${pluralize(total, 'lead', 'leads')}${hasActiveFilters(filters) ? ' com os filtros aplicados' : ' na base'}. Escolha o status de cada lead: é salvo na hora.`}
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
        <Table className="table-fixed text-xs">
          <colgroup>
            <col className="w-[13%]" />
            <col className="w-[9%]" />
            <col className="w-[9%]" />
            <col className="w-[11%]" />
            <col className="w-[10%]" />
            <col className="w-[8%]" />
            <col className="w-[5%]" />
            <col className="w-[5%]" />
            <col className="w-[12%]" />
            <col className="w-[5%]" />
            <col className="w-[13%]" />
          </colgroup>
          <thead>
            <tr>
              <Th className="px-2">Empresa</Th>
              <Th className="px-2">Categoria</Th>
              <Th className="px-2">Cidade</Th>
              <Th className="px-2">Telefone</Th>
              <Th className="px-2">E-mail</Th>
              <Th className="px-2">Instagram</Th>
              <Th className="px-2">Site</Th>
              <Th className="px-2 text-right">Nota</Th>
              <Th className="px-2">Endereço</Th>
              <Th className="px-2">Maps</Th>
              <Th className="px-2">Status</Th>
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
              const hidden = <span className="text-muted-foreground">—</span>;
              const cell = 'px-2 break-words';
              return (
                <Tr key={lead.id} className="align-top">
                  <Td className={`${cell} font-medium`}>
                    <Link href={`/leads/${lead.id}`} className="underline-offset-2 hover:underline">
                      {lead.name}
                    </Link>
                  </Td>
                  <Td className={cell}>{lead.category ?? hidden}</Td>
                  <Td className={cell}>
                    {lead.city ?? hidden}
                    {lead.state && <span className="text-muted-foreground"> / {lead.state}</span>}
                  </Td>
                  <Td className={`${cell} tabular`}>
                    {blocked ? (
                      <span className="text-red-600 dark:text-red-400">Bloqueado</span>
                    ) : phones.length > 0 ? (
                      phones.map((phone) => <div key={phone}>{formatPhone(phone)}</div>)
                    ) : (
                      hidden
                    )}
                  </Td>
                  <Td className={`${cell} break-all`}>
                    {!blocked && emails.length > 0 ? emails.join(', ') : hidden}
                  </Td>
                  <Td className={`${cell} break-all`}>
                    {!blocked && lead.instagram ? `@${lead.instagram}` : hidden}
                  </Td>
                  <Td className={cell}>{lead.hasWebsite ? 'Tem' : 'Sem'}</Td>
                  <Td className={`${cell} tabular text-right`}>
                    {lead.rating !== null ? lead.rating.toString().replace('.', ',') : hidden}
                  </Td>
                  <Td className={cell}>{lead.address ?? hidden}</Td>
                  <Td className={cell}>
                    {
                      <a
                        href={mapsLink({
                          mapsUrl: lead.mapsUrl,
                          name: lead.name,
                          address: lead.address,
                          city: lead.city,
                          state: lead.state,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline-offset-2 hover:underline"
                      >
                        Abrir
                      </a>
                    }
                  </Td>
                  <Td className="px-2">
                    <StatusSelect
                      leadId={lead.id}
                      name={lead.name}
                      status={lead.prospectStatus}
                      statuses={prospectStatuses}
                      className="min-w-0"
                    />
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
