import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { LeadActions } from '@/components/lead-actions';
import { QuickAttempt } from '@/components/leads/quick-attempt';
import { StageBadge } from '@/components/stage-badge';
import { Badge } from '@/components/ui/badge';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { formatDate, formatPhone } from '@/lib/format';
import { listDueToday } from '@/server/leads/queries';

export const dynamic = 'force-dynamic';

function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

export default async function HojePage() {
  const leads = await listDueToday();
  const today = startOfToday();
  const overdue = leads.filter((lead) => lead.nextFollowUpAt && lead.nextFollowUpAt < today).length;

  return (
    <>
      <PageHeader
        title="Hoje"
        description={
          leads.length === 0
            ? 'Nenhum follow-up para hoje.'
            : `${leads.length} follow-ups para fazer${overdue ? `, ${overdue} atrasados` : ''}. Ordenados pelo score.`
        }
      />
      {leads.length === 0 ? (
        <p className="border-border bg-surface text-muted-foreground rounded-xl border border-dashed px-6 py-12 text-center text-sm">
          Tudo em dia. Importe uma planilha para encontrar novos leads.
        </p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Negócio</Th>
              <Th>Etapa</Th>
              <Th>Follow-up</Th>
              <Th className="text-right">Score</Th>
              <Th>Contato</Th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => {
              const phone = lead.identifiers[0]?.valueNormalized;
              const late = lead.nextFollowUpAt !== null && lead.nextFollowUpAt < today;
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
                      {lead.city}
                      {phone && ` · ${formatPhone(phone)}`}
                    </div>
                  </Td>
                  <Td>
                    <StageBadge stage={lead.stage} />
                  </Td>
                  <Td className="tabular">
                    {formatDate(lead.nextFollowUpAt)}{' '}
                    {late && <Badge tone="danger">Atrasado</Badge>}
                  </Td>
                  <Td className="tabular text-right font-medium">{lead.score}</Td>
                  <Td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <LeadActions phone={phone} name={lead.name} />
                      <QuickAttempt leadId={lead.id} name={lead.name} stage={lead.stage} />
                    </div>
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
