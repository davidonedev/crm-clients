import type { Stage } from '@/generated/prisma/client';

export const STAGE_LABEL: Record<Stage, string> = {
  NEW: 'Novo',
  CONTACTED: 'Contatado',
  REPLIED: 'Respondeu',
  INTERESTED: 'Interessado',
  PROPOSAL_SENT: 'Proposta enviada',
  WON: 'Ganho',
  LOST: 'Perdido',
  DO_NOT_CONTACT: 'Não contatar',
};

export type StageTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

export const STAGE_TONE: Record<Stage, StageTone> = {
  NEW: 'neutral',
  CONTACTED: 'info',
  REPLIED: 'info',
  INTERESTED: 'warning',
  PROPOSAL_SENT: 'warning',
  WON: 'success',
  LOST: 'neutral',
  DO_NOT_CONTACT: 'danger',
};

import type { BatchStatus } from '@/generated/prisma/client';

export const BATCH_STATUS_LABEL: Record<BatchStatus, string> = {
  MAPPING: 'Mapeando colunas',
  REVIEWING: 'Em revisão',
  COMMITTED: 'Concluída',
  UNDONE: 'Desfeita',
};

export const BATCH_STATUS_TONE: Record<BatchStatus, StageTone> = {
  MAPPING: 'neutral',
  REVIEWING: 'warning',
  COMMITTED: 'success',
  UNDONE: 'neutral',
};

/** Para onde levar o usuário ao abrir uma importação, conforme a situação dela. */
export function batchHref(batch: { id: string; status: BatchStatus }): string {
  return batch.status === 'MAPPING'
    ? `/importar/${batch.id}/mapeamento`
    : `/importar/${batch.id}/revisao`;
}
