import { describe, expect, it } from 'vitest';
import { normalizePhone, normalizePhones, phoneKind, splitPhones } from '@/lib/normalize';

describe('normalizePhone', () => {
  it.each([
    '(11) 98765-4321',
    '11987654321',
    '+55 11 98765 4321',
    '5511987654321',
    '011 98765-4321',
    '0 11 98765 4321',
    ' 11 9 8765 4321 ',
  ])('reconhece %s como o mesmo número', (raw) => {
    expect(normalizePhone(raw)).toBe('+5511987654321');
  });

  it('adiciona o nono dígito a celular antigo de 8 dígitos', () => {
    expect(normalizePhone('(11) 8765-4321')).toBe('+5511987654321');
    expect(normalizePhone('1167654321')).toBe('+5511967654321');
  });

  it('mantém fixo sem nono dígito', () => {
    expect(normalizePhone('(11) 3333-4444')).toBe('+551133334444');
    expect(normalizePhone('+55 11 3333-4444')).toBe('+551133334444');
  });

  it('aceita DDD 55 sem confundir com código do país', () => {
    expect(normalizePhone('(55) 98765-4321')).toBe('+5555987654321');
  });

  it.each(['', 'abc', '98765-4321', '123', '+55 11 98765 43210', '0800 123 4567'])(
    'rejeita %j',
    (raw) => {
      expect(normalizePhone(raw)).toBeNull();
    },
  );

  it('usa outro país quando informado', () => {
    expect(normalizePhone('+1 415 555 2671', 'US')).toBe('+14155552671');
    expect(normalizePhone('(415) 555-2671', 'US')).toBe('+14155552671');
    expect(normalizePhone('12', 'US')).toBeNull();
  });
});

describe('splitPhones / normalizePhones', () => {
  it('separa por /, ;, vírgula, quebra de linha e " e "', () => {
    expect(splitPhones('11 98765-4321 / 11 3333-4444')).toHaveLength(2);
    expect(splitPhones('11987654321; 1133334444')).toHaveLength(2);
    expect(splitPhones('11987654321, 1133334444')).toHaveLength(2);
    expect(splitPhones('11987654321\n1133334444')).toHaveLength(2);
    expect(splitPhones('11987654321 e 1133334444')).toHaveLength(2);
  });

  it('descarta partes sem dígitos', () => {
    expect(splitPhones('sem telefone')).toEqual([]);
    expect(splitPhones('')).toEqual([]);
  });

  it('normaliza, remove inválidos e repetidos', () => {
    expect(normalizePhones('(11) 98765-4321 / 11987654321 / 123 / (11) 3333-4444')).toEqual([
      '+5511987654321',
      '+551133334444',
    ]);
  });
});

describe('phoneKind', () => {
  it('separa celular de fixo', () => {
    expect(phoneKind('+5511987654321')).toBe('mobile');
    expect(phoneKind('+551133334444')).toBe('landline');
  });

  it('retorna null para número desconhecido', () => {
    expect(phoneKind('lixo')).toBeNull();
  });
});
