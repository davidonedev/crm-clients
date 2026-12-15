import Link from 'next/link';
import { Search } from 'lucide-react';
import { LeadActions } from '@/components/lead-actions';
import { PageHeader } from '@/components/page-header';
import { StageBadge } from '@/components/stage-badge';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { formatDate, formatPhone } from '@/lib/format';
import { listLeads } from '@/server/leads/queries';

export const dynamic = 'force-dynamic';

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const { leads, total } = await listLeads(q);

  return (
    <>
      <PageHeader
        title="Leads"
        description={`${total} ${total === 1 ? 'lead' : 'leads'}${q ? ` para “${q}”` : ' na base'}. Ordenados pelo score.`}
        actions={
          <form role="search" className="relative">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden
            />
            <input
              name="q"
              defaultValue={q}
              placeholder="Buscar por nome"
              aria-label="Buscar lead por nome"
              className="border-border bg-surface placeholder:text-muted-foreground h-9 w-64 rounded-lg border pr-3 pl-9 text-sm"
            />
          </form>
        }
      />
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
    </>
  );
}
