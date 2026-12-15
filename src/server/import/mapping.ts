import { z } from 'zod';

export const IMPORT_FIELDS = [
  'name',
  'phone',
  'whatsapp',
  'mapsUrl',
  'category',
  'city',
  'state',
  'address',
  'rating',
  'reviewsCount',
  'website',
  'instagram',
  'email',
  'cnpj',
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number];
export type ColumnMap = Partial<Record<ImportField, string>>;

export const FIELD_LABEL: Record<ImportField, string> = {
  name: 'Nome do negócio',
  phone: 'Telefone',
  whatsapp: 'WhatsApp',
  mapsUrl: 'Link do Google Maps',
  category: 'Categoria',
  city: 'Cidade',
  state: 'Estado (UF)',
  address: 'Endereço',
  rating: 'Nota',
  reviewsCount: 'Nº de avaliações',
  website: 'Site',
  instagram: 'Instagram',
  email: 'E-mail',
  cnpj: 'CNPJ',
};

/** Sinônimos por campo, já na forma normalizada de `headerKey`. */
const SYNONYMS: Record<ImportField, string[]> = {
  name: [
    'nome',
    'name',
    'title',
    'titulo',
    'empresa',
    'razao social',
    'nome fantasia',
    'negocio',
    'estabelecimento',
  ],
  phone: [
    'telefone',
    'phone',
    'fone',
    'celular',
    'tel',
    'contato',
    'phone number',
    'telefone 1',
    'phoneunformatted',
  ],
  whatsapp: ['whatsapp', 'whats', 'zap', 'wpp'],
  mapsUrl: [
    'url',
    'link maps',
    'link do maps',
    'google maps',
    'maps url',
    'mapsurl',
    'googlemapsurl',
    'place url',
    'link',
  ],
  category: ['categoria', 'category', 'categoryname', 'segmento', 'ramo', 'tipo', 'atividade'],
  city: ['cidade', 'city', 'municipio'],
  state: ['uf', 'estado', 'state'],
  address: ['endereco', 'address', 'street', 'rua', 'logradouro'],
  rating: ['nota', 'rating', 'totalscore', 'avaliacao', 'stars', 'estrelas'],
  reviewsCount: ['avaliacoes', 'reviews', 'reviewscount', 'numero de avaliacoes', 'qtd avaliacoes'],
  website: ['site', 'website', 'web', 'pagina', 'url do site'],
  instagram: ['instagram', 'insta', 'ig', 'instagrams'],
  email: ['email', 'e mail', 'correio'],
  cnpj: ['cnpj'],
};

/** Minúsculas, sem acento, só letras/dígitos separados por espaço. */
export function headerKey(header: string): string {
  return header
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Sugere o mapeamento por sinônimos: primeiro coincidência exata, depois por trecho.
 * Cada coluna é usada em no máximo um campo.
 */
export function suggestMapping(headers: string[]): ColumnMap {
  const keyed = headers.map((header) => ({ header, key: headerKey(header) }));
  const used = new Set<string>();
  const map: ColumnMap = {};

  const assign = (match: (key: string, synonym: string) => boolean) => {
    for (const field of IMPORT_FIELDS) {
      if (map[field]) continue;
      for (const synonym of SYNONYMS[field]) {
        const found = keyed.find(({ header, key }) => !used.has(header) && match(key, synonym));
        if (found) {
          map[field] = found.header;
          used.add(found.header);
          break;
        }
      }
    }
  };

  assign((key, synonym) => key === synonym);
  assign((key, synonym) => synonym.length >= 4 && key.includes(synonym));
  return map;
}

export const columnMapSchema = z.object(
  Object.fromEntries(IMPORT_FIELDS.map((field) => [field, z.string().min(1).optional()])) as Record<
    ImportField,
    z.ZodOptional<z.ZodString>
  >,
);

const CONTACT_FIELDS: ImportField[] = [
  'phone',
  'whatsapp',
  'mapsUrl',
  'cnpj',
  'instagram',
  'email',
];

/** Retorna a mensagem de erro (pt-BR) ou null se o mapeamento é utilizável. */
export function validateMapping(map: ColumnMap, headers: string[]): string | null {
  if (!map.name) return 'Escolha qual coluna é o nome do negócio.';
  if (!CONTACT_FIELDS.some((field) => map[field])) {
    return 'Escolha ao menos uma coluna de contato (telefone, WhatsApp, link do Maps, CNPJ, Instagram ou e-mail).';
  }
  const missing = Object.values(map).find((column) => column && !headers.includes(column));
  if (missing) return `A coluna "${missing}" não existe nesta planilha.`;
  return null;
}
