export const PERIODS = {
  '7': { label: '7 dias', days: 7 },
  '30': { label: '30 dias', days: 30 },
  '90': { label: '90 dias', days: 90 },
  tudo: { label: 'Tudo', days: null },
} as const;

export type PeriodKey = keyof typeof PERIODS;

export const DEFAULT_PERIOD: PeriodKey = '30';

export function parsePeriod(value: string | undefined): PeriodKey {
  return value && value in PERIODS ? (value as PeriodKey) : DEFAULT_PERIOD;
}

/** Início do período (meia-noite local, contando o dia de hoje); null = sem limite. */
export function periodStart(period: PeriodKey, now: Date = new Date()): Date | null {
  const days = PERIODS[period].days;
  if (days === null) return null;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return start;
}

export interface Funnel {
  imported: number;
  contacted: number;
  replied: number;
  proposals: number;
  won: number;
}

/** Taxa em porcentagem inteira; null quando não há base para comparar. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

export const formatPercent = (value: number | null): string => (value === null ? '—' : `${value}%`);
