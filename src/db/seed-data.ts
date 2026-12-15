/**
 * Dados fictícios determinísticos, compartilhados entre o seed e o gerador de fixtures.
 * Não use dados reais aqui.
 */
import type { Stage } from '@/generated/prisma/client';

export interface SeedLead {
  index: number;
  name: string;
  category: string;
  city: string;
  state: string;
  phone: string; // E.164
  placeId: string;
  mapsUrl: string;
  rating: number;
  reviewsCount: number;
  hasWebsite: boolean;
  instagram: string | null;
  stage: Stage;
  doNotContact: boolean;
}

const CATEGORIES = [
  'Pizzaria',
  'Salão de Beleza',
  'Oficina Mecânica',
  'Clínica',
  'Barbearia',
  'Padaria',
  'Academia',
  'Pet Shop',
  'Restaurante',
  'Estúdio de Tatuagem',
] as const;

const NAME_PREFIXES = [
  'Pizzaria',
  'Salão',
  'Oficina',
  'Clínica',
  'Barbearia',
  'Padaria',
  'Academia',
  'Pet Shop',
  'Restaurante',
  'Estúdio',
];
const OWNERS = ['do João', 'da Maria', 'Central', 'Bom Gosto', 'Real'];

const CITIES = [
  { city: 'São Paulo', state: 'SP', ddd: '11' },
  { city: 'Campinas', state: 'SP', ddd: '19' },
  { city: 'Curitiba', state: 'PR', ddd: '41' },
  { city: 'Belo Horizonte', state: 'MG', ddd: '31' },
  { city: 'Rio de Janeiro', state: 'RJ', ddd: '21' },
] as const;

const STAGES: Stage[] = [
  'NEW',
  'NEW',
  'CONTACTED',
  'REPLIED',
  'INTERESTED',
  'PROPOSAL_SENT',
  'LOST',
  'WON',
];

export const SEED_LEAD_COUNT = 50;

export function placeUrl(placeId: string): string {
  return `https://www.google.com/maps/place/?q=place_id:${placeId}`;
}

export function buildSeedLeads(): SeedLead[] {
  return Array.from({ length: SEED_LEAD_COUNT }, (_, i) => {
    const place = CITIES[(i + Math.floor(i / 10)) % CITIES.length];
    const doNotContact = i % 17 === 5;
    const placeId = `ChIJseed${String(i).padStart(3, '0')}`;
    return {
      index: i,
      name: `${NAME_PREFIXES[i % 10]} ${OWNERS[Math.floor(i / 10)]}`,
      category: CATEGORIES[i % 10],
      city: place.city,
      state: place.state,
      phone: `+55${place.ddd}9${String(70000000 + i * 13579).padStart(8, '0')}`,
      placeId,
      mapsUrl: placeUrl(placeId),
      rating: Math.round((3.8 + (i % 12) / 10) * 10) / 10,
      reviewsCount: 5 + i * 3,
      hasWebsite: i % 10 === 9,
      instagram: i % 3 === 0 ? `seed_negocio_${i}` : null,
      stage: doNotContact ? 'DO_NOT_CONTACT' : STAGES[i % STAGES.length],
      doNotContact,
    };
  });
}
