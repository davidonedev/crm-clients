import { describe, expect, it } from 'vitest';
import { headerKey, suggestMapping, validateMapping } from '@/server/import/mapping';

describe('suggestMapping', () => {
  it('reconhece colunas em português', () => {
    expect(
      suggestMapping(['Nome', 'Telefone', 'Cidade', 'UF', 'Categoria', 'Link Maps', 'Instagram']),
    ).toEqual({
      name: 'Nome',
      phone: 'Telefone',
      city: 'Cidade',
      state: 'UF',
      category: 'Categoria',
      mapsUrl: 'Link Maps',
      instagram: 'Instagram',
    });
  });

  it('reconhece o formato do extrator Apify', () => {
    const map = suggestMapping([
      'title',
      'phone',
      'url',
      'categoryName',
      'address',
      'city',
      'state',
      'totalScore',
      'reviewsCount',
      'website',
    ]);
    expect(map).toMatchObject({
      name: 'title',
      phone: 'phone',
      mapsUrl: 'url',
      category: 'categoryName',
      address: 'address',
      city: 'city',
      state: 'state',
      rating: 'totalScore',
      reviewsCount: 'reviewsCount',
      website: 'website',
    });
  });

  it.each([
    ['Fone', 'phone'],
    ['Celular', 'phone'],
    ['Empresa', 'name'],
    ['E-mail', 'email'],
    ['Endereço', 'address'],
  ] as const)('"%s" → %s', (header, field) => {
    expect(suggestMapping([header])[field]).toBe(header);
  });

  it('usa cada coluna uma vez só', () => {
    const map = suggestMapping(['Telefone']);
    expect(Object.values(map)).toEqual(['Telefone']);
  });

  it('casa por trecho quando não há coincidência exata', () => {
    expect(suggestMapping(['Telefone Comercial']).phone).toBe('Telefone Comercial');
  });

  it('não sugere nada para colunas desconhecidas', () => {
    expect(suggestMapping(['xyz', 'abc'])).toEqual({});
  });
});

describe('headerKey', () => {
  it('normaliza acentos, caixa e pontuação', () => {
    expect(headerKey('  E-mail  ')).toBe('e mail');
    expect(headerKey('Endereço')).toBe('endereco');
  });
});

describe('validateMapping', () => {
  const headers = ['Nome', 'Tel'];
  it('exige nome e alguma chave de contato', () => {
    expect(validateMapping({}, headers)).toMatch(/nome/i);
    expect(validateMapping({ name: 'Nome' }, headers)).toMatch(/contato/i);
    expect(validateMapping({ name: 'Nome', phone: 'Tel' }, headers)).toBeNull();
  });

  it('aceita contato por link do Maps, mesmo sem telefone', () => {
    expect(validateMapping({ name: 'Nome', mapsUrl: 'Nome' }, headers)).toBeNull();
  });

  it('rejeita coluna inexistente', () => {
    expect(validateMapping({ name: 'Nome', phone: 'Fantasma' }, headers)).toMatch(/Fantasma/);
  });
});
