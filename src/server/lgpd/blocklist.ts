import { createHash } from 'node:crypto';
import type { IdentifierType, PrismaClient } from '@/generated/prisma/client';
import type { DedupRow } from '@/server/dedup';

/** Chaves que identificam uma pessoa e por isso entram na lista de bloqueio (place_id não). */
const BLOCKABLE: IdentifierType[] = ['PHONE', 'WHATSAPP', 'EMAIL', 'CNPJ', 'INSTAGRAM'];

/** WhatsApp e telefone são a mesma chave. */
export function blockType(type: IdentifierType): IdentifierType {
  return type === 'WHATSAPP' ? 'PHONE' : type;
}

export function isBlockable(type: IdentifierType): boolean {
  return BLOCKABLE.includes(type);
}

/** SHA-256 de "TIPO:valor". Só o hash é guardado depois que os dados pessoais são apagados. */
export function hashIdentifier(type: IdentifierType, value: string): string {
  return createHash('sha256')
    .update(`${blockType(type)}:${value}`)
    .digest('hex');
}

/** Linhas da planilha que casam com um pedido de exclusão (uma consulta para o lote inteiro). */
export async function findBlockedRows(db: PrismaClient, rows: DedupRow[]): Promise<Set<number>> {
  const hashesByRow = new Map<number, string[]>();
  const all = new Set<string>();
  for (const row of rows) {
    const hashes = row.identifiers
      .filter((id) => isBlockable(id.type))
      .map((id) => hashIdentifier(id.type, id.value));
    hashes.forEach((hash) => all.add(hash));
    hashesByRow.set(row.rowNumber, hashes);
  }
  if (all.size === 0) return new Set();

  const found = await db.blocklistEntry.findMany({
    where: { valueHash: { in: [...all] } },
    select: { valueHash: true },
  });
  const blocked = new Set(found.map((entry) => entry.valueHash));
  return new Set(
    [...hashesByRow]
      .filter(([, hashes]) => hashes.some((hash) => blocked.has(hash)))
      .map(([row]) => row),
  );
}
