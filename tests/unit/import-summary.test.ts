import { describe, expect, it } from 'vitest';
import { summaryLine } from '@/lib/import-summary';

describe('summaryLine', () => {
  it('monta o resumo do plano', () => {
    expect(
      summaryLine({
        totalRows: 480,
        newCount: 312,
        prospected: 141,
        neverContacted: 0,
        possibleDup: 19,
        invalid: 8,
        inFileDup: 0,
      }),
    ).toBe('480 linhas · 312 novos · 141 já prospectados · 19 possíveis duplicados · 8 inválidos');
  });

  it('inclui já na base e repetidos só quando existem; singulariza', () => {
    expect(
      summaryLine({
        totalRows: 1,
        newCount: 1,
        prospected: 1,
        neverContacted: 2,
        possibleDup: 1,
        invalid: 1,
        inFileDup: 1,
      }),
    ).toBe(
      '1 linha · 1 novo · 1 já prospectado · 2 já na base (nunca contatados) · 1 possível duplicado · 1 inválido · 1 repetido na planilha',
    );
  });
});
