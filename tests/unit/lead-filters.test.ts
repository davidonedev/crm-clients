import { describe, expect, it } from 'vitest';
import { filtersToQuery, hasActiveFilters, parseLeadFilters, toCsv } from '@/lib/lead-filters';

describe('parseLeadFilters', () => {
  it('lê os filtros da URL', () => {
    const f = parseLeadFilters({
      q: ' pizza ',
      cidade: 'Recife',
      etapa: 'NEW',
      scoreMin: '40',
      nunca: '1',
      pagina: '3',
    });
    expect(f).toMatchObject({
      q: 'pizza',
      cidade: 'Recife',
      etapa: 'NEW',
      scoreMin: 40,
      nunca: true,
      pagina: 3,
    });
  });

  it('ignora valores inválidos em vez de falhar', () => {
    const f = parseLeadFilters({ etapa: 'XYZ', scoreMin: 'abc', pagina: '-4', q: '' });
    expect(f.etapa).toBeUndefined();
    expect(f.scoreMin).toBeUndefined();
    expect(f.pagina).toBe(1);
    expect(f.q).toBeUndefined();
    expect(hasActiveFilters(f)).toBe(false);
  });

  it('usa o primeiro valor quando o parâmetro se repete', () => {
    expect(parseLeadFilters({ cidade: ['Olinda', 'Recife'] }).cidade).toBe('Olinda');
  });
});

describe('filtersToQuery', () => {
  it('serializa só o que está ativo e aceita extras', () => {
    const f = parseLeadFilters({ cidade: 'São Paulo', nunca: '1' });
    const query = new URLSearchParams(filtersToQuery(f, { pagina: '2' }));
    expect(query.get('cidade')).toBe('São Paulo');
    expect(query.get('nunca')).toBe('1');
    expect(query.get('pagina')).toBe('2');
    expect(query.has('q')).toBe(false);
  });
});

describe('toCsv', () => {
  it('usa ; com BOM, escapa aspas e quebras de linha', () => {
    const csv = toCsv(
      ['A', 'B'],
      [
        ['x;y', 'diz "oi"'],
        ['linha\n2', 5],
      ],
    );
    expect(csv.startsWith('\uFEFFA;B\r\n')).toBe(true);
    expect(csv).toContain('"x;y";"diz ""oi"""');
    expect(csv).toContain('"linha\n2";5');
  });

  it('neutraliza fórmulas, mas não números negativos', () => {
    const csv = toCsv(['A'], [['=SOMA(1)'], [-3], [null]]);
    expect(csv).toContain("'=SOMA(1)");
    expect(csv).toContain('\r\n-3\r\n');
  });
});
