import type { IdentifierType } from '@/generated/prisma/client';
import type { DedupIdentifier } from './types';

/** Telefone e WhatsApp são a mesma chave para fins de deduplicação. */
export type KeyGroup = 'PLACE_ID' | 'CNPJ' | 'PHONE' | 'INSTAGRAM' | 'EMAIL';

/** Ordem das regras exatas: a primeira que casar vence. */
export const KEY_GROUP_ORDER: readonly KeyGroup[] = [
  'PLACE_ID',
  'CNPJ',
  'PHONE',
  'INSTAGRAM',
  'EMAIL',
];

const GROUP_OF: Record<IdentifierType, KeyGroup> = {
  PLACE_ID: 'PLACE_ID',
  CNPJ: 'CNPJ',
  PHONE: 'PHONE',
  WHATSAPP: 'PHONE',
  INSTAGRAM: 'INSTAGRAM',
  EMAIL: 'EMAIL',
};

export const TYPES_OF_GROUP: Record<KeyGroup, IdentifierType[]> = {
  PLACE_ID: ['PLACE_ID'],
  CNPJ: ['CNPJ'],
  PHONE: ['PHONE', 'WHATSAPP'],
  INSTAGRAM: ['INSTAGRAM'],
  EMAIL: ['EMAIL'],
};

export function groupOf(type: IdentifierType): KeyGroup {
  return GROUP_OF[type];
}

export function keyOf(group: KeyGroup, value: string): string {
  return `${group}:${value}`;
}

/** Chaves da linha, na ordem de prioridade das regras e sem repetir. */
export function rowKeys(identifiers: DedupIdentifier[]): { group: KeyGroup; value: string }[] {
  const seen = new Set<string>();
  const keys: { group: KeyGroup; value: string }[] = [];
  for (const group of KEY_GROUP_ORDER) {
    for (const { type, value } of identifiers) {
      if (groupOf(type) !== group || !value) continue;
      const key = keyOf(group, value);
      if (seen.has(key)) continue;
      seen.add(key);
      keys.push({ group, value });
    }
  }
  return keys;
}
