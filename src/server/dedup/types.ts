import type { IdentifierType, MatchStatus } from '@/generated/prisma/client';

export interface DedupIdentifier {
  type: IdentifierType;
  /** Valor já normalizado (E.164, place_id, CNPJ só dígitos, handle, e-mail). */
  value: string;
}

export interface DedupRow {
  rowNumber: number;
  /** Nome já normalizado (`normalizeName`); vazio ou null torna a linha inválida. */
  name: string | null;
  /** Cidade como chave comparável (`cityKey`); sem cidade, a similaridade de nome é ignorada. */
  cityKey: string | null;
  identifiers: DedupIdentifier[];
}

export type MatchRule =
  | 'PLACE_ID'
  | 'CNPJ'
  | 'PHONE'
  | 'INSTAGRAM'
  | 'EMAIL'
  | 'NAME_SIMILARITY'
  | 'IN_FILE_PHONE'
  | 'IN_FILE_PLACE_ID'
  | 'IN_FILE_CNPJ'
  | 'IN_FILE_INSTAGRAM'
  | 'IN_FILE_EMAIL';

export interface DedupResult {
  rowNumber: number;
  matchStatus: MatchStatus;
  invalidReason?: string;
  matchedLeadId?: string;
  /** Para repetidos na planilha: linha que será importada no lugar desta. */
  matchedRowNumber?: number;
  matchRule?: MatchRule;
  matchScore?: number;
}

export const DEFAULT_SIMILARITY_THRESHOLD = 0.6;
