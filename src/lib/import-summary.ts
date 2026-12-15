import { pluralize } from '@/lib/format';

export interface SummaryCounts {
  totalRows: number;
  newCount: number;
  prospected: number;
  neverContacted: number;
  possibleDup: number;
  invalid: number;
  inFileDup: number;
}

/** "480 linhas · 312 novos · 141 já prospectados · 19 possíveis duplicados · 8 inválidos" */
export function summaryLine(c: SummaryCounts): string {
  const parts = [
    pluralize(c.totalRows, 'linha', 'linhas'),
    pluralize(c.newCount, 'novo', 'novos'),
    pluralize(c.prospected, 'já prospectado', 'já prospectados'),
    ...(c.neverContacted > 0 ? [`${c.neverContacted} já na base (nunca contatados)`] : []),
    pluralize(c.possibleDup, 'possível duplicado', 'possíveis duplicados'),
    pluralize(c.invalid, 'inválido', 'inválidos'),
    ...(c.inFileDup > 0
      ? [pluralize(c.inFileDup, 'repetido na planilha', 'repetidos na planilha')]
      : []),
  ];
  return parts.join(' · ');
}
