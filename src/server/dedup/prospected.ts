import type { Stage } from '@/generated/prisma/client';

/** "Já prospectado": ao menos 1 interação OU etapa diferente de NEW. */
export function isAlreadyProspected(lead: { stage: Stage; interactionsCount: number }): boolean {
  return lead.interactionsCount > 0 || lead.stage !== 'NEW';
}
