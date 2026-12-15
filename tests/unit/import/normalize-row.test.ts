import { describe, expect, it } from 'vitest';
import { normalizeImportRow, toDedupRow } from '@/server/import/normalize-row';

const map = {
  name: 'Nome',
  phone: 'Tel',
  whatsapp: 'Zap',
  mapsUrl: 'Maps',
  city: 'Cidade',
  state: 'UF',
  rating: 'Nota',
  reviewsCount: 'Aval',
  website: 'Site',
  instagram: 'Insta',
  email: 'Email',
  cnpj: 'CNPJ',
  category: 'Cat',
};

describe('normalizeImportRow', () => {
  const row = normalizeImportRow(
    {
      Nome: 'Pizzaria do João LTDA',
      Tel: '(11) 98765-4321 / 11 3333-4444',
      Zap: '11987654321',
      Maps: 'https://www.google.com/maps/place/?q=place_id:ChIJabc123',
      Cidade: 'são paulo',
      UF: 'São Paulo',
      Nota: '4,6',
      Aval: '1.234',
      Site: '',
      Insta: 'https://instagram.com/Pizza_Joao/ outro',
      Email: 'CONTATO@Pizza.com',
      CNPJ: '11.222.333/0001-81',
      Cat: 'Pizzaria',
    },
    map,
  );

  it('normaliza cada campo', () => {
    expect(row).toMatchObject({
      name: 'Pizzaria do João LTDA',
      nameNormalized: 'pizzaria do joao',
      city: 'São Paulo',
      cityKey: 'sao paulo',
      state: 'SP',
      rating: 4.6,
      reviewsCount: 1234,
      hasWebsite: false,
      instagram: 'pizza_joao',
      email: 'contato@pizza.com',
      cnpj: '11222333000181',
      placeId: 'ChIJabc123',
      category: 'Pizzaria',
    });
  });

  it('junta telefone e WhatsApp sem repetir', () => {
    expect(row.phones).toEqual(['+5511987654321', '+551133334444']);
  });

  it('gera identificadores para a deduplicação', () => {
    const dedup = toDedupRow(7, row);
    expect(dedup.rowNumber).toBe(7);
    expect(dedup.name).toBe('pizzaria do joao');
    expect(dedup.identifiers.map((i) => i.type)).toEqual([
      'PHONE',
      'PHONE',
      'PLACE_ID',
      'CNPJ',
      'INSTAGRAM',
      'EMAIL',
    ]);
  });

  it('tolera campos ausentes e inválidos', () => {
    const empty = normalizeImportRow({ Nome: 'X', Tel: 'abc', Nota: 'n/d', Site: 'N/A' }, map);
    expect(empty).toMatchObject({
      phones: [],
      rating: null,
      reviewsCount: null,
      hasWebsite: false,
      city: null,
      cityKey: null,
    });
  });

  it('reconhece site preenchido', () => {
    expect(normalizeImportRow({ Nome: 'X', Site: 'https://x.com.br' }, map).hasWebsite).toBe(true);
  });

  it('colunas não mapeadas ficam vazias', () => {
    const only = normalizeImportRow(
      { Nome: 'X', Tel: '11987654321' },
      { name: 'Nome', phone: 'Tel' },
    );
    expect(only.city).toBeNull();
    expect(only.phones).toEqual(['+5511987654321']);
  });
});
