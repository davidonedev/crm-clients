import type { Stage } from '@/generated/prisma/client';
import { isOpenStage } from '@/lib/stage-rules';

/** Colunas do quadro, na ordem do funil. "Não contatar" aparece só para consulta. */
export const BOARD_STAGES: readonly Stage[] = [
  'NEW',
  'CONTACTED',
  'REPLIED',
  'INTERESTED',
  'PROPOSAL_SENT',
  'WON',
  'LOST',
  'DO_NOT_CONTACT',
];

/** Etapas que aceitam soltar um card (e de onde se pode arrastar). */
export const isDraggableStage = (stage: Stage): boolean => stage !== 'DO_NOT_CONTACT';

export type MovePlan =
  | { kind: 'none' }
  | { kind: 'direct' }
  | { kind: 'ask-reason' }
  | { kind: 'ask-date' }
  | { kind: 'blocked'; message: string };

/**
 * O que fazer ao soltar um card de `from` em `to`:
 * perdido pede motivo; sair de NEW para etapa em andamento pede a data do follow-up;
 * "Não contatar" não se move pelo quadro (é uma decisão de privacidade, feita na ficha).
 */
export function planMove(from: Stage, to: Stage): MovePlan {
  if (from === to) return { kind: 'none' };
  if (from === 'DO_NOT_CONTACT' || to === 'DO_NOT_CONTACT') {
    return { kind: 'blocked', message: 'Para bloquear ou desbloquear um lead, use a ficha dele.' };
  }
  if (to === 'LOST') return { kind: 'ask-reason' };
  if (from === 'NEW' && isOpenStage(to)) return { kind: 'ask-date' };
  return { kind: 'direct' };
}

/** Distribui os leads nas colunas, mantendo a ordem recebida. */
export function groupByStage<T extends { stage: Stage }>(leads: T[]): Record<Stage, T[]> {
  const columns = Object.fromEntries(BOARD_STAGES.map((stage) => [stage, [] as T[]])) as Record<
    Stage,
    T[]
  >;
  for (const lead of leads) columns[lead.stage].push(lead);
  return columns;
}
