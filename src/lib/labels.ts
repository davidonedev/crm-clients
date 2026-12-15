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

import type { Decision, MatchStatus } from '@/generated/prisma/client';

export const DECISION_LABEL: Record<Decision, string> = {
  IMPORT: 'Importar',
  SKIP: 'Ignorar',
  MERGE: 'Mesclar',
  REACTIVATE: 'Reativar prospecção',
  IMPORT_AS_NEW: 'Importar como novo',
};

export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  NEW: 'Novo',
  EXISTING: 'Já na base',
  POSSIBLE_DUPLICATE: 'Possível duplicado',
  INVALID: 'Inválido',
  IN_FILE_DUPLICATE: 'Repetido na planilha',
};

export const MATCH_RULE_LABEL: Record<string, string> = {
  PLACE_ID: 'mesmo link do Google Maps',
  CNPJ: 'mesmo CNPJ',
  PHONE: 'mesmo telefone',
  INSTAGRAM: 'mesmo Instagram',
  EMAIL: 'mesmo e-mail',
  NAME_SIMILARITY: 'nome parecido na mesma cidade',
  IN_FILE_PHONE: 'mesmo telefone',
  IN_FILE_PLACE_ID: 'mesmo link do Google Maps',
  IN_FILE_CNPJ: 'mesmo CNPJ',
  IN_FILE_INSTAGRAM: 'mesmo Instagram',
  IN_FILE_EMAIL: 'mesmo e-mail',
};

import type { Channel, Outcome } from '@/generated/prisma/client';

export const CHANNEL_LABEL: Record<Channel, string> = {
  WHATSAPP: 'WhatsApp',
  CALL: 'Ligação',
  EMAIL: 'E-mail',
  VISIT: 'Visita',
  INSTAGRAM: 'Instagram',
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  NO_ANSWER: 'Sem resposta',
  REPLIED: 'Respondeu',
  INTERESTED: 'Interessado',
  DECLINED: 'Recusou',
  INVALID_NUMBER: 'Número inválido',
};
