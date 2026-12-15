import { describe, expect, it } from 'vitest';
import { normalizeName } from '@/lib/normalize';

describe('normalizeName', () => {
  it('remove acentos, pontuação e caixa', () => {
    expect(normalizeName('  Pizzaria do João!! ')).toBe('pizzaria do joao');
    expect(normalizeName('Café & Cia.')).toBe('cafe cia');
  });

  it('remove sufixos societários', () => {
    expect(normalizeName('Pizzaria do João LTDA')).toBe('pizzaria do joao');
    expect(normalizeName('Pizzaria do João Ltda.')).toBe('pizzaria do joao');
    expect(normalizeName('Padaria Real S/A')).toBe('padaria real');
    expect(normalizeName('Oficina Central EIRELI')).toBe('oficina central');
    expect(normalizeName('Maria MEI')).toBe('maria');
    expect(normalizeName('Pizzaria do João LTDA - ME')).toBe('pizzaria do joao');
  });

  it('duas grafias do mesmo negócio ficam iguais', () => {
    expect(normalizeName('Pizzaria do João LTDA')).toBe(normalizeName('Pizzaria do Joao'));
  });

  it('não apaga o nome se ele for só o sufixo', () => {
    expect(normalizeName('ME')).toBe('me');
    expect(normalizeName('')).toBe('');
  });

  it('não remove sufixo no meio do nome', () => {
    expect(normalizeName('Me Leva Viagens')).toBe('me leva viagens');
  });
});
