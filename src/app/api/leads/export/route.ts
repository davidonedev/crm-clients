import { prisma } from '@/db/client';
import { parseLeadFilters, toCsv } from '@/lib/lead-filters';
import { STAGE_LABEL } from '@/lib/labels';
import { mapsLink } from '@/lib/maps';
import { exportLeads } from '@/server/leads/list';

export const dynamic = 'force-dynamic';

const isoDate = (date: Date | null): string => (date ? date.toISOString().slice(0, 10) : '');

/** Exporta o que está filtrado na tela. Quem pediu para não ser contatado sai sem telefone/e-mail. */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const leads = await exportLeads(prisma, parseLeadFilters(params));

  const csv = toCsv(
    [
      'Nome',
      'Categoria',
      'Cidade',
      'UF',
      'Etapa',
      'Score',
      'Telefones',
      'E-mail',
      'Endereço',
      'Nota',
      'Avaliações',
      'Tem site',
      'Instagram',
      'Maps',
      'Último contato',
      'Próximo follow-up',
      'Status',
      'Comentário',
      'Etiquetas',
    ],
    leads.map((lead) => [
      lead.name,
      lead.category,
      lead.city,
      lead.state,
      STAGE_LABEL[lead.stage],
      lead.score,
      lead.doNotContact
        ? ''
        : lead.identifiers
            .filter((i) => i.type === 'PHONE' || i.type === 'WHATSAPP')
            .map((i) => i.valueNormalized)
            .filter((value, index, all) => all.indexOf(value) === index)
            .join(' / '),
      lead.doNotContact
        ? ''
        : lead.identifiers
            .filter((i) => i.type === 'EMAIL')
            .map((i) => i.valueNormalized)
            .join(' / '),
      lead.address,
      lead.rating,
      lead.reviewsCount,
      lead.hasWebsite ? 'Sim' : 'Não',
      lead.doNotContact ? '' : lead.instagram,
      mapsLink(lead),
      isoDate(lead.lastContactedAt),
      isoDate(lead.nextFollowUpAt),
      lead.prospectStatus,
      lead.comment,
      lead.tags.map((t) => t.tag.name).join(', '),
    ]),
  );

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="leads-${isoDate(new Date())}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
