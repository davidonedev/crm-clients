import { rowKeys, keyOf } from './groups';
import type { DedupResult, DedupRow, MatchRule } from './types';

export interface PreparedRows {
  /** Linhas inválidas e repetidas, já resolvidas sem consultar o banco. */
  settled: DedupResult[];
  /** Primeira ocorrência de cada negócio: estas vão para a consulta no banco. */
  candidates: DedupRow[];
}

/**
 * Parte pura da deduplicação: separa inválidas e repetidas dentro da própria planilha.
 * Só a primeira ocorrência de cada negócio segue para a checagem no banco.
 */
export function prepareRows(rows: DedupRow[]): PreparedRows {
  const settled: DedupResult[] = [];
  const candidates: DedupRow[] = [];
  const firstRowByKey = new Map<string, number>();

  for (const row of rows) {
    const keys = rowKeys(row.identifiers);

    if (!row.name?.trim()) {
      settled.push({
        rowNumber: row.rowNumber,
        matchStatus: 'INVALID',
        invalidReason: 'Linha sem nome.',
      });
      continue;
    }
    if (keys.length === 0) {
      settled.push({
        rowNumber: row.rowNumber,
        matchStatus: 'INVALID',
        invalidReason: 'Linha sem telefone, e-mail, Instagram, CNPJ ou link do Maps.',
      });
      continue;
    }

    const repeated = keys.find(({ group, value }) => firstRowByKey.has(keyOf(group, value)));
    if (repeated) {
      const firstRow = firstRowByKey.get(keyOf(repeated.group, repeated.value))!;
      // As chaves da linha repetida também apontam para a primeira, para agrupar cadeias.
      for (const { group, value } of keys) {
        const key = keyOf(group, value);
        if (!firstRowByKey.has(key)) firstRowByKey.set(key, firstRow);
      }
      settled.push({
        rowNumber: row.rowNumber,
        matchStatus: 'IN_FILE_DUPLICATE',
        matchedRowNumber: firstRow,
        matchRule: `IN_FILE_${repeated.group}` as MatchRule,
      });
      continue;
    }

    for (const { group, value } of keys) firstRowByKey.set(keyOf(group, value), row.rowNumber);
    candidates.push(row);
  }

  return { settled, candidates };
}
