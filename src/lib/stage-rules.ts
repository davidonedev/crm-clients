import type { Stage } from '@/generated/prisma/client';
import { STAGE_LABEL } from '@/lib/labels';

/** Etapas em que o lead segue na fila de follow-up. */
export const OPEN_STAGES: readonly Stage[] = [
  'CONTACTED',
  'REPLIED',
  'INTERESTED',
  'PROPOSAL_SENT',
];

export const isOpenStage = (stage: Stage): boolean => OPEN_STAGES.includes(stage);

export interface StageChange {
  from: Stage;
  to: Stage;
  lostReason?: string | null;
  nextFollowUpAt?: Date | null;
}

/**
 * Regras do funil. Retorna a mensagem de erro (pt-BR) ou null se a mudança é válida.
 * - Lead "Não contatar" não muda de etapa (primeiro remove-se o bloqueio).
 * - Perdido exige motivo.
 * - Sair de NEW para uma etapa em andamento exige a data do próximo follow-up.
 */
export function validateStageChange({
  from,
  to,
  lostReason,
  nextFollowUpAt,
}: StageChange): string | null {
  if (from === to) return `O lead já está em "${STAGE_LABEL[to]}".`;
  if (from === 'DO_NOT_CONTACT') {
    return 'Este lead está como "Não contatar". Remova o bloqueio antes de mudar de etapa.';
  }
  if (to === 'LOST' && !lostReason?.trim()) return 'Informe o motivo da perda.';
  if (from === 'NEW' && isOpenStage(to) && !nextFollowUpAt)
    return 'Informe a data do próximo follow-up.';
  return null;
}
