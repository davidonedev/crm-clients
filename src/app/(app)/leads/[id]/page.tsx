import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/db/client';
import { ContactActions } from '@/components/lead/contact-actions';
import { DoNotContactButton, EraseButton, TagEditor } from '@/components/lead/danger-zone';
import { InteractionForm, StageForm } from '@/components/lead/forms';
import { StageBadge } from '@/components/stage-badge';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/field';
import { formatDate, formatDateTime, formatPhone } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CommentBox, StatusSelect } from '@/components/leads/prospect-fields';
import { mapsLink } from '@/lib/maps';
import { getLeadDetail } from '@/server/leads/detail';
import { getAppSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

const KIND_DOT = {
  interaction: 'bg-blue-500',
  stage: 'bg-amber-500',
  import: 'bg-muted-foreground',
} as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="grid gap-3">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </Card>
  );
}

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, { lostReasons, prospectStatuses }] = await Promise.all([
    getLeadDetail(prisma, id),
    getAppSettings(prisma),
  ]);
  if (!detail) notFound();
  const { lead, templates, allTags, timeline } = detail;

  const phone =
    lead.identifiers.find((i) => i.type === 'WHATSAPP' || i.type === 'PHONE')?.valueNormalized ??
    null;
  const fields: [string, string | null][] = [
    ['Categoria', lead.category],
    ['Cidade', [lead.city, lead.state].filter(Boolean).join(' / ') || null],
    ['Endereço', lead.address],
    [
      'Nota',
      lead.rating !== null
        ? `${lead.rating.toString().replace('.', ',')} (${lead.reviewsCount ?? 0} avaliações)`
        : null,
    ],
    ['Site', lead.hasWebsite ? 'Tem site' : 'Sem site'],
    ['Instagram', lead.instagram ? `@${lead.instagram}` : null],
    ['Primeiro contato', lead.firstContactedAt ? formatDate(lead.firstContactedAt) : null],
    ['Último contato', lead.lastContactedAt ? formatDate(lead.lastContactedAt) : null],
    ['Próximo follow-up', lead.nextFollowUpAt ? formatDate(lead.nextFollowUpAt) : null],
    ['Motivo da perda', lead.lostReason],
  ];

  return (
    <>
      <Link
        href="/leads"
        className="text-muted-foreground [@media(hover:hover)]:hover:text-foreground mb-4 inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Leads
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{lead.name}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {[lead.category, lead.city].filter(Boolean).join(' · ')}
            {phone && ` · ${formatPhone(phone)}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StageBadge stage={lead.stage} />
          <Badge tone="neutral" className="tabular">
            Score {lead.score}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-4">
          <Section title="Contato">
            <ContactActions
              phone={phone}
              blocked={lead.doNotContact}
              variables={{ nome: lead.name, cidade: lead.city, categoria: lead.category }}
              templates={templates.map((t) => ({ id: t.id, name: t.name, body: t.body }))}
            />
          </Section>

          <Section title="Dados">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {fields
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground text-xs">{label}</dt>
                    <dd className="tabular">{value}</dd>
                  </div>
                ))}
            </dl>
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
              className="w-fit text-sm underline underline-offset-2"
            >
              Abrir no Google Maps
            </a>
          </Section>

          <Section title="Chaves de identificação">
            <ul className="grid gap-1 text-sm">
              {lead.identifiers.map((i) => (
                <li key={i.id} className="flex gap-2">
                  <span className="text-muted-foreground w-20 shrink-0 text-xs">{i.type}</span>
                  <span className="tabular min-w-0 break-all">
                    {i.type === 'PHONE' || i.type === 'WHATSAPP'
                      ? formatPhone(i.valueNormalized)
                      : i.valueNormalized}
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Etiquetas">
            <TagEditor
              leadId={lead.id}
              tags={lead.tags.map((t) => ({ id: t.tag.id, name: t.tag.name }))}
              suggestions={allTags.map((t) => t.name)}
            />
          </Section>

          <Section title="Linha do tempo">
            {timeline.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nada registrado ainda.</p>
            ) : (
              <ol className="grid gap-3">
                {timeline.map((item, index) => (
                  <li key={index} className="flex gap-3">
                    <span
                      className={cn('mt-1.5 size-2 shrink-0 rounded-full', KIND_DOT[item.kind])}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{item.title}</p>
                      {item.detail && (
                        <p className="text-muted-foreground text-sm break-words">{item.detail}</p>
                      )}
                      <p className="tabular text-muted-foreground text-xs">
                        {formatDateTime(item.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>

        <div className="grid content-start gap-4">
          {!lead.doNotContact && (
            <>
              <Section title="Registrar tentativa">
                <InteractionForm leadId={lead.id} stage={lead.stage} />
              </Section>
              <Section title="Etapa do funil">
                <StageForm leadId={lead.id} stage={lead.stage} lostReasons={lostReasons} />
              </Section>
            </>
          )}
          <Section title="Status da prospecção">
            <StatusSelect
              leadId={lead.id}
              name={lead.name}
              status={lead.prospectStatus}
              statuses={prospectStatuses}
              className="w-full"
            />
            <CommentBox
              leadId={lead.id}
              name={lead.name}
              comment={lead.comment}
              className="w-full"
            />
          </Section>
          <Section title="Privacidade (LGPD)">
            <DoNotContactButton leadId={lead.id} blocked={lead.doNotContact} />
            <EraseButton leadId={lead.id} />
          </Section>
        </div>
      </div>
    </>
  );
}
