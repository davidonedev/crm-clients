import { describe, expect, it } from 'vitest';
import { normalizeCnpj, normalizeEmail, normalizeInstagram } from '@/lib/normalize';

describe('normalizeCnpj', () => {
  it('aceita CNPJ válido com ou sem máscara', () => {
    expect(normalizeCnpj('11.222.333/0001-81')).toBe('11222333000181');
    expect(normalizeCnpj('11222333000181')).toBe('11222333000181');
  });

  it('recupera zeros à esquerda perdidos', () => {
    expect(normalizeCnpj('00.360.305/0001-04')).toBe('00360305000104');
    expect(normalizeCnpj('360305000104')).toBe('00360305000104');
  });

  it('rejeita dígito verificador errado, repetidos e tamanho inválido', () => {
    expect(normalizeCnpj('11.222.333/0001-82')).toBeNull();
    expect(normalizeCnpj('11111111111111')).toBeNull();
    expect(normalizeCnpj('123')).toBeNull();
    expect(normalizeCnpj('')).toBeNull();
  });
});

describe('normalizeInstagram', () => {
  it.each([
    ['@Pizzaria_Joao', 'pizzaria_joao'],
    ['https://www.instagram.com/pizzaria_joao/', 'pizzaria_joao'],
    ['instagram.com/pizzaria_joao?igsh=abc', 'pizzaria_joao'],
    ['  PIZZARIA.JOAO ', 'pizzaria.joao'],
  ])('%s → %s', (raw, expected) => {
    expect(normalizeInstagram(raw)).toBe(expected);
  });

  it('rejeita vazio, posts e handles inválidos', () => {
    expect(normalizeInstagram('')).toBeNull();
    expect(normalizeInstagram('https://instagram.com/p/Cabc123/')).toBeNull();
    expect(normalizeInstagram('nome com espaço')).toBeNull();
    expect(normalizeInstagram('a'.repeat(31))).toBeNull();
  });
});

describe('normalizeEmail', () => {
  it('normaliza e valida', () => {
    expect(normalizeEmail('  Contato@Padaria.COM.br ')).toBe('contato@padaria.com.br');
    expect(normalizeEmail('sem-arroba')).toBeNull();
    expect(normalizeEmail('a@b')).toBeNull();
    expect(normalizeEmail('')).toBeNull();
  });
});
