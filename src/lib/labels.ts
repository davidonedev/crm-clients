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
