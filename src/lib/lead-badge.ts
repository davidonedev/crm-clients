import { formatDate, pluralize } from '@/lib/format';
import { STAGE_LABEL, type StageTone } from '@/lib/labels';
import type { Stage } from '@/generated/prisma/client';

interface BadgeLead {
  stage: Stage;
  lostReason: string | null;
  doNotContact: boolean;
  lastContactedAt: Date | null;
  interactionsCount: number;
  alreadyProspected: boolean;
}

/** Texto do selo mostrado em lead que já existe: "Já prospectado em 12/03/2026 · Perdido (sem interesse) · 3 tentativas". */
export function leadBadge(lead: BadgeLead): { text: string; tone: StageTone } {
  if (lead.doNotContact)
    return { text: 'Não contatar · não pode ser reimportado nem reativado', tone: 'danger' };
  if (!lead.alreadyProspected) return { text: 'Já na base · nunca contatado', tone: 'neutral' };

  const stage =
    lead.stage === 'LOST' && lead.lostReason
      ? `${STAGE_LABEL.LOST} (${lead.lostReason.toLowerCase()})`
      : STAGE_LABEL[lead.stage];
  const parts = [
    lead.lastContactedAt
      ? `Já prospectado em ${formatDate(lead.lastContactedAt)}`
      : 'Já prospectado',
    stage,
    ...(lead.interactionsCount > 0
      ? [pluralize(lead.interactionsCount, 'tentativa', 'tentativas')]
      : []),
  ];
  return { text: parts.join(' · '), tone: 'warning' };
}
