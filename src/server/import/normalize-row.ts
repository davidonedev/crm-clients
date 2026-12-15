import { z } from 'zod';
import {
  cityKey,
  extractPlaceId,
  normalizeCity,
  normalizeCnpj,
  normalizeEmail,
  normalizeInstagram,
  normalizeName,
  normalizePhones,
  normalizeState,
} from '@/lib/normalize';
import { validMapsUrl } from '@/lib/maps';
import type { DedupRow } from '@/server/dedup';
import type { ColumnMap } from './mapping';

export const normalizedRowSchema = z.object({
  name: z.string(),
  nameNormalized: z.string(),
  category: z.string().nullable(),
  city: z.string().nullable(),
  cityKey: z.string().nullable(),
  state: z.string().nullable(),
  address: z.string().nullable(),
  mapsUrl: z.string().nullable(),
  placeId: z.string().nullable(),
  rating: z.number().nullable(),
  reviewsCount: z.number().int().nullable(),
  hasWebsite: z.boolean(),
  instagram: z.string().nullable(),
  email: z.string().nullable(),
  cnpj: z.string().nullable(),
  phones: z.array(z.string()),
  rawPhone: z.string().nullable(),
});

export type NormalizedRow = z.infer<typeof normalizedRowSchema>;

const cell = (raw: Record<string, string>, column: string | undefined): string =>
  column ? (raw[column] ?? '').trim() : '';

const orNull = (value: string): string | null => (value ? value : null);

function parseDecimal(value: string): number | null {
  const cleaned = value.replace(',', '.').replace(/[^\d.-]/g, '');
  if (!/\d/.test(cleaned)) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

function parseCount(value: string): number | null {
  const digits = value.replace(/\D/g, '');
  return digits ? Number(digits) : null;
}

/** "Sem site" = vazio ou marcadores comuns de ausência. */
function hasWebsite(value: string): boolean {
  return value !== '' && !/^(-|n\/?a|não|nao|sem site|none|null)$/i.test(value);
}

export function normalizeImportRow(raw: Record<string, string>, map: ColumnMap): NormalizedRow {
  const name = cell(raw, map.name);
  const mapsUrl = cell(raw, map.mapsUrl);
  const phoneText = [cell(raw, map.phone), cell(raw, map.whatsapp)].filter(Boolean).join(' / ');
  const city = normalizeCity(cell(raw, map.city));
  const instagramRaw = cell(raw, map.instagram).split(/[\s,;]+/)[0] ?? '';

  return {
    name,
    nameNormalized: normalizeName(name),
    category: orNull(cell(raw, map.category)),
    city,
    cityKey: city ? cityKey(city) : null,
    state: normalizeState(cell(raw, map.state)),
    address: orNull(cell(raw, map.address)),
    mapsUrl: validMapsUrl(mapsUrl),
    placeId: mapsUrl ? extractPlaceId(mapsUrl) : null,
    rating: parseDecimal(cell(raw, map.rating)),
    reviewsCount: parseCount(cell(raw, map.reviewsCount)),
    hasWebsite: hasWebsite(cell(raw, map.website)),
    instagram: normalizeInstagram(instagramRaw),
    email: normalizeEmail(cell(raw, map.email)),
    cnpj: normalizeCnpj(cell(raw, map.cnpj)),
    phones: normalizePhones(phoneText),
    rawPhone: orNull(phoneText),
  };
}

/** Converte a linha normalizada no formato esperado pela deduplicação. */
export function toDedupRow(rowNumber: number, row: NormalizedRow): DedupRow {
  const identifiers: DedupRow['identifiers'] = [
    ...row.phones.map((value) => ({ type: 'PHONE' as const, value })),
    ...(row.placeId ? [{ type: 'PLACE_ID' as const, value: row.placeId }] : []),
    ...(row.cnpj ? [{ type: 'CNPJ' as const, value: row.cnpj }] : []),
    ...(row.instagram ? [{ type: 'INSTAGRAM' as const, value: row.instagram }] : []),
    ...(row.email ? [{ type: 'EMAIL' as const, value: row.email }] : []),
  ];
  return { rowNumber, name: row.nameNormalized, cityKey: row.cityKey, identifiers };
}
