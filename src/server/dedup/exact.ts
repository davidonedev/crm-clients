import type { PrismaClient } from '@/generated/prisma/client';
import { KEY_GROUP_ORDER, TYPES_OF_GROUP, groupOf, keyOf, rowKeys, type KeyGroup } from './groups';
import type { DedupResult, DedupRow, MatchRule } from './types';

/** Uma única consulta traz todos os leads que compartilham qualquer chave da planilha. */
async function loadLeadsByKey(db: PrismaClient, rows: DedupRow[]): Promise<Map<string, string>> {
  const valuesByGroup = new Map<KeyGroup, Set<string>>();
  for (const row of rows) {
    for (const { group, value } of rowKeys(row.identifiers)) {
      if (!valuesByGroup.has(group)) valuesByGroup.set(group, new Set());
      valuesByGroup.get(group)!.add(value);
    }
  }
  if (valuesByGroup.size === 0) return new Map();

  const found = await db.leadIdentifier.findMany({
    where: {
      OR: KEY_GROUP_ORDER.filter((group) => valuesByGroup.has(group)).map((group) => ({
        type: { in: TYPES_OF_GROUP[group] },
        valueNormalized: { in: [...valuesByGroup.get(group)!] },
      })),
    },
    select: { type: true, valueNormalized: true, leadId: true },
  });

  const leadByKey = new Map<string, string>();
  for (const { type, valueNormalized, leadId } of found) {
    const key = keyOf(groupOf(type), valueNormalized);
    // Se PHONE e WHATSAPP apontarem para leads diferentes, PHONE tem prioridade.
    if (!leadByKey.has(key) || type === 'PHONE') leadByKey.set(key, leadId);
  }
  return leadByKey;
}

export interface ExactMatches {
  matched: DedupResult[];
  remaining: DedupRow[];
}

/** Regras 1 a 4: PLACE_ID, CNPJ, telefone/WhatsApp, Instagram/e-mail. A primeira que casar vence. */
export async function findExactMatches(db: PrismaClient, rows: DedupRow[]): Promise<ExactMatches> {
  const leadByKey = await loadLeadsByKey(db, rows);
  const matched: DedupResult[] = [];
  const remaining: DedupRow[] = [];

  for (const row of rows) {
    const keys = rowKeys(row.identifiers);
    const hit = keys.find(({ group, value }) => leadByKey.has(keyOf(group, value)));
    if (!hit) {
      remaining.push(row);
      continue;
    }
    matched.push({
      rowNumber: row.rowNumber,
      matchStatus: 'EXISTING',
      matchedLeadId: leadByKey.get(keyOf(hit.group, hit.value)),
      matchRule: hit.group as MatchRule,
      matchScore: 1,
    });
  }
  return { matched, remaining };
}
