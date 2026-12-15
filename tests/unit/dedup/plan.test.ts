import { describe, expect, it } from 'vitest';
import { isAlreadyProspected, prepareRows, type DedupRow } from '@/server/dedup';

const row = (
  rowNumber: number,
  name: string | null,
  ids: DedupRow['identifiers'] = [],
): DedupRow => ({
  rowNumber,
  name,
  cityKey: 'sao paulo',
  identifiers: ids,
});
const phone = (value: string) => ({ type: 'PHONE' as const, value });

describe('prepareRows', () => {
  it('marca linha sem nome como inválida', () => {
    const { settled, candidates } = prepareRows([
      row(1, '', [phone('+5511987654321')]),
      row(2, null, [phone('+5511987654322')]),
    ]);
    expect(settled.map((r) => r.matchStatus)).toEqual(['INVALID', 'INVALID']);
    expect(settled[0].invalidReason).toMatch(/sem nome/i);
    expect(candidates).toEqual([]);
  });

  it('marca linha sem nenhuma chave de contato como inválida', () => {
    const { settled } = prepareRows([
      row(1, 'pizzaria', []),
      row(2, 'padaria', [{ type: 'PHONE', value: '' }]),
    ]);
    expect(settled.every((r) => r.matchStatus === 'INVALID')).toBe(true);
    expect(settled[0].invalidReason).toMatch(/telefone/i);
  });

  it('agrupa repetidos pela mesma chave e mantém só a primeira', () => {
    const { settled, candidates } = prepareRows([
      row(1, 'pizzaria do joao', [phone('+5511987654321')]),
      row(2, 'pizzaria do joao', [phone('+5511987654321')]),
      row(3, 'outra', [phone('+5511999990000')]),
      row(4, 'pizzaria joao', [{ type: 'WHATSAPP', value: '+5511987654321' }]),
    ]);
    expect(candidates.map((r) => r.rowNumber)).toEqual([1, 3]);
    expect(settled).toEqual([
      {
        rowNumber: 2,
        matchStatus: 'IN_FILE_DUPLICATE',
        matchedRowNumber: 1,
        matchRule: 'IN_FILE_PHONE',
      },
      {
        rowNumber: 4,
        matchStatus: 'IN_FILE_DUPLICATE',
        matchedRowNumber: 1,
        matchRule: 'IN_FILE_PHONE',
      },
    ]);
  });

  it('detecta repetição por place_id, CNPJ, Instagram e e-mail', () => {
    const { settled } = prepareRows([
      row(1, 'a', [
        { type: 'PLACE_ID', value: 'ChIJa' },
        { type: 'EMAIL', value: 'a@a.com' },
      ]),
      row(2, 'b', [{ type: 'PLACE_ID', value: 'ChIJa' }]),
      row(3, 'c', [{ type: 'EMAIL', value: 'a@a.com' }]),
      row(4, 'd', [{ type: 'CNPJ', value: '11222333000181' }]),
      row(5, 'e', [{ type: 'CNPJ', value: '11222333000181' }]),
      row(6, 'f', [{ type: 'INSTAGRAM', value: 'zz' }]),
      row(7, 'g', [{ type: 'INSTAGRAM', value: 'zz' }]),
    ]);
    expect(settled.map((r) => r.matchRule)).toEqual([
      'IN_FILE_PLACE_ID',
      'IN_FILE_EMAIL',
      'IN_FILE_CNPJ',
      'IN_FILE_INSTAGRAM',
    ]);
  });

  it('encadeia: a linha 3 repete a 2, que repetia a 1', () => {
    const { settled } = prepareRows([
      row(1, 'a', [phone('+5511900000001')]),
      row(2, 'a', [phone('+5511900000001'), { type: 'EMAIL', value: 'x@x.com' }]),
      row(3, 'a', [{ type: 'EMAIL', value: 'x@x.com' }]),
    ]);
    expect(settled.map((r) => r.matchedRowNumber)).toEqual([1, 1]);
  });

  it('linhas inválidas não "consomem" chaves de outras', () => {
    const { candidates } = prepareRows([
      row(1, '', [phone('+5511900000001')]),
      row(2, 'ok', [phone('+5511900000001')]),
    ]);
    expect(candidates.map((r) => r.rowNumber)).toEqual([2]);
  });

  it('lista vazia não quebra', () => {
    expect(prepareRows([])).toEqual({ settled: [], candidates: [] });
  });
});

describe('isAlreadyProspected', () => {
  it('é prospectado com interação ou etapa diferente de NEW', () => {
    expect(isAlreadyProspected({ stage: 'NEW', interactionsCount: 0 })).toBe(false);
    expect(isAlreadyProspected({ stage: 'NEW', interactionsCount: 1 })).toBe(true);
    expect(isAlreadyProspected({ stage: 'CONTACTED', interactionsCount: 0 })).toBe(true);
    expect(isAlreadyProspected({ stage: 'LOST', interactionsCount: 0 })).toBe(true);
  });
});
