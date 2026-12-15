import type { Decision, MatchStatus, Stage } from '@/generated/prisma/client';

export interface DecisionContext {
  matchStatus: MatchStatus;
  /** Lead já existente com o qual a linha casou (se houver). */
  lead?: { stage: Stage; doNotContact: boolean } | null;
}

/**
 * Decisões permitidas por situação. Lead "Não contatar" só pode ser ignorado: nunca é reimportado nem reativado.
 * Repetidos na planilha e inválidos também só podem ser ignorados.
 */
export function allowedDecisions({ matchStatus, lead }: DecisionContext): Decision[] {
  if (lead?.doNotContact) return ['SKIP'];
  const canReactivate = lead !== null && lead !== undefined && lead.stage !== 'NEW';
  switch (matchStatus) {
    case 'NEW':
      return ['IMPORT', 'SKIP'];
    case 'EXISTING':
      return canReactivate ? ['SKIP', 'MERGE', 'REACTIVATE'] : ['SKIP', 'MERGE'];
    case 'POSSIBLE_DUPLICATE':
      return canReactivate
        ? ['SKIP', 'MERGE', 'REACTIVATE', 'IMPORT_AS_NEW']
        : ['SKIP', 'MERGE', 'IMPORT_AS_NEW'];
    default:
      return ['SKIP'];
  }
}

export function isDecisionAllowed(context: DecisionContext, decision: Decision): boolean {
  return allowedDecisions(context).includes(decision);
}

export interface PlanCounts {
  import: number;
  merge: number;
  reactivate: number;
  skip: number;
  /** Possíveis duplicados ainda sem decisão: bloqueiam a confirmação. */
  pending: number;
}

/** O que vai acontecer ao confirmar, a partir das linhas já decididas. */
export function summarizePlan(
  rows: { matchStatus: MatchStatus; decision: Decision | null; count: number }[],
): PlanCounts {
  const plan: PlanCounts = { import: 0, merge: 0, reactivate: 0, skip: 0, pending: 0 };
  for (const { matchStatus, decision, count } of rows) {
    if (!decision) {
      if (matchStatus === 'POSSIBLE_DUPLICATE') plan.pending += count;
      else plan.skip += count;
      continue;
    }
    if (decision === 'IMPORT' || decision === 'IMPORT_AS_NEW') plan.import += count;
    else if (decision === 'MERGE') plan.merge += count;
    else if (decision === 'REACTIVATE') plan.reactivate += count;
    else plan.skip += count;
  }
  return plan;
}
