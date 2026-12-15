const UF_BY_NAME: Record<string, string> = {
  acre: 'AC',
  alagoas: 'AL',
  amapa: 'AP',
  amazonas: 'AM',
  bahia: 'BA',
  ceara: 'CE',
  'distrito federal': 'DF',
  'espirito santo': 'ES',
  goias: 'GO',
  maranhao: 'MA',
  'mato grosso': 'MT',
  'mato grosso do sul': 'MS',
  'minas gerais': 'MG',
  para: 'PA',
  paraiba: 'PB',
  parana: 'PR',
  pernambuco: 'PE',
  piaui: 'PI',
  'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN',
  'rio grande do sul': 'RS',
  rondonia: 'RO',
  roraima: 'RR',
  'santa catarina': 'SC',
  'sao paulo': 'SP',
  sergipe: 'SE',
  tocantins: 'TO',
};
const UFS = new Set(Object.values(UF_BY_NAME));
const LOWERCASE_WORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

function unaccent(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Chave para comparar cidades: minúsculas, sem acentos, espaços colapsados. */
export function cityKey(raw: string): string {
  return unaccent(raw).toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Nome de cidade para exibição: "SAO paulo" → "Sao Paulo"; preserva acentos digitados. */
export function normalizeCity(raw: string): string | null {
  const words = raw.trim().replace(/\s+/g, ' ').toLowerCase().split(' ').filter(Boolean);
  if (words.length === 0) return null;
  return words
    .map((word, i) =>
      i > 0 && LOWERCASE_WORDS.has(word) ? word : word[0].toUpperCase() + word.slice(1),
    )
    .join(' ');
}

/** UF de 2 letras a partir da sigla ou do nome do estado, ou null. */
export function normalizeState(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const upper = value.toUpperCase();
  if (UFS.has(upper)) return upper;
  return UF_BY_NAME[cityKey(value)] ?? null;
}
