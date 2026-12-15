/**
 * Gera as planilhas de exemplo em tests/fixtures/ a partir dos dados do seed.
 * Uso: pnpm fixtures
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildSeedLeads, placeUrl } from '../src/db/seed-data';

const OUT_DIR = 'tests/fixtures';

function csv(rows: string[][]): string {
  const escape = (cell: string) => (/[",\n;]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell);
  return rows.map((row) => row.map(escape).join(',')).join('\n') + '\n';
}

/** +5511987654321 → (11) 98765-4321 */
function formatBr(e164: string): string {
  const d = e164.slice(3);
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const seed = buildSeedLeads();

// Planilha 1: estilo extrator do Google Maps (Apify), só negócios novos. 30 linhas.
const NEW_NAMES = ['Doceria', 'Lavanderia', 'Ótica', 'Floricultura', 'Papelaria', 'Sorveteria'];
const NEW_OWNERS = ['Aurora', 'Estrela', 'Horizonte', 'Sol Nascente', 'Vila Nova'];
const NEW_CITIES = [
  { city: 'Santos', state: 'SP', ddd: '13' },
  { city: 'Londrina', state: 'PR', ddd: '43' },
  { city: 'Niterói', state: 'RJ', ddd: '21' },
];

const mapsRows: string[][] = [
  [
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
  ],
];
for (let i = 0; i < 30; i++) {
  const place = NEW_CITIES[i % NEW_CITIES.length];
  const raw = String(60000000 + i * 7919).padStart(8, '0');
  mapsRows.push([
    `${NEW_NAMES[i % NEW_NAMES.length]} ${NEW_OWNERS[i % NEW_OWNERS.length]}`,
    `(${place.ddd}) 9${raw.slice(0, 4)}-${raw.slice(4)}`,
    placeUrl(`ChIJfixture${String(i).padStart(3, '0')}`),
    NEW_NAMES[i % NEW_NAMES.length],
    `Rua das Flores, ${100 + i}`,
    place.city,
    place.state,
    (4 + (i % 10) / 10).toFixed(1),
    String(10 + i * 4),
    '',
  ]);
}

// Planilha 2: colunas em português, com duplicados de propósito.
const existing = seed[0]; // Pizzaria do João, São Paulo
const dnc = seed.find((l) => l.doNotContact)!;
const lost = seed.find((l) => l.stage === 'LOST')!;
const byPlace = seed[7];

const dupRows: string[][] = [
  ['Nome', 'Telefone', 'Cidade', 'UF', 'Categoria', 'Link Maps', 'Instagram'],
];
const digits = existing.phone.slice(1); // 5511...
const local = digits.slice(2);
// 1–4: mesmo telefone escrito de 4 formas (1 existente + 3 repetidos na planilha)
dupRows.push(['Pizzaria do João', formatBr(existing.phone), 'São Paulo', 'SP', 'Pizzaria', '', '']);
dupRows.push(['Pizzaria do João', local, 'São Paulo', 'SP', 'Pizzaria', '', '']);
dupRows.push([
  'Pizzaria do João',
  `+55 ${local.slice(0, 2)} ${local.slice(2, 7)} ${local.slice(7)}`,
  'São Paulo',
  'SP',
  'Pizzaria',
  '',
  '',
]);
dupRows.push(['Pizzaria do João', digits, 'São Paulo', 'SP', 'Pizzaria', '', '']);
// 5: nome parecido, telefone diferente, mesma cidade → possível duplicado
dupRows.push(['Pizzaria do João LTDA', '(11) 91111-2222', 'São Paulo', 'SP', 'Pizzaria', '', '']);
// 6: lead "Não contatar"
dupRows.push([dnc.name, formatBr(dnc.phone), dnc.city, dnc.state, dnc.category, '', '']);
// 7: lead já prospectado e perdido
dupRows.push([lost.name, formatBr(lost.phone), lost.city, lost.state, lost.category, '', '']);
// 8: mesmo place_id, telefone diferente
dupRows.push([
  `${byPlace.name} (filial)`,
  '(11) 93333-4444',
  byPlace.city,
  byPlace.state,
  byPlace.category,
  byPlace.mapsUrl,
  '',
]);
// 9–10: inválidas (sem nome; sem nenhuma chave de contato)
dupRows.push(['', '(11) 95555-6666', 'São Paulo', 'SP', 'Padaria', '', '']);
dupRows.push(['Mercadinho Sem Contato', '', 'São Paulo', 'SP', 'Mercado', '', '']);
// 11–15: novos de verdade
for (let i = 0; i < 5; i++) {
  dupRows.push([
    `Marmitaria Nova ${i + 1}`,
    `(11) 9${8000 + i}-${1000 + i}`,
    'São Paulo',
    'SP',
    'Restaurante',
    '',
    i % 2 ? `@marmitaria_${i + 1}` : '',
  ]);
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(`${OUT_DIR}/google-maps-novos.csv`, csv(mapsRows), 'utf8');
writeFileSync(`${OUT_DIR}/lista-com-duplicados.csv`, csv(dupRows), 'utf8');
console.log('Fixtures geradas em tests/fixtures/');
