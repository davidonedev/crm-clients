import { z } from 'zod';

export const PAGE_SIZE = 50;

const text = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((v) => v || undefined);

const filtersSchema = z.object({
  q: text,
  cidade: text,
  categoria: text,
  etapa: z
    .enum([
      'NEW',
      'CONTACTED',
      'REPLIED',
      'INTERESTED',
      'PROPOSAL_SENT',
      'WON',
      'LOST',
      'DO_NOT_CONTACT',
    ])
    .optional()
    .catch(undefined),
  scoreMin: z.coerce.number().int().min(0).max(100).optional().catch(undefined),
  lote: text,
  nunca: z
    .string()
    .optional()
    .transform((v) => v === '1'),
  tag: text,
  status: text,
  pagina: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
});

export type LeadFilters = z.infer<typeof filtersSchema>;

type Params = Record<string, string | string[] | undefined>;

/** Lê os filtros da URL; valores inválidos são ignorados em vez de quebrar a página. */
export function parseLeadFilters(params: Params): LeadFilters {
  const flat = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  return filtersSchema.parse(flat);
}

/** Query string só com os filtros ativos (sem a página). */
export function filtersToQuery(filters: LeadFilters, extra: Record<string, string> = {}): string {
  const query = new URLSearchParams();
  if (filters.q) query.set('q', filters.q);
  if (filters.cidade) query.set('cidade', filters.cidade);
  if (filters.categoria) query.set('categoria', filters.categoria);
  if (filters.etapa) query.set('etapa', filters.etapa);
  if (filters.scoreMin !== undefined) query.set('scoreMin', String(filters.scoreMin));
  if (filters.lote) query.set('lote', filters.lote);
  if (filters.nunca) query.set('nunca', '1');
  if (filters.tag) query.set('tag', filters.tag);
  if (filters.status) query.set('status', filters.status);
  for (const [key, value] of Object.entries(extra)) query.set(key, value);
  return query.toString();
}

export const hasActiveFilters = (filters: LeadFilters): boolean => filtersToQuery(filters) !== '';

/**
 * CSV para Excel brasileiro: separador ";", BOM UTF-8 e aspas dobradas.
 * Células que começam com = + - @ ganham um apóstrofo para não virarem fórmula.
 */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  const cell = (value: string | number | null | undefined): string => {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@]/.test(text) && typeof value === 'string') text = `'${text}`;
    return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return '\uFEFF' + [header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n') + '\r\n';
}
