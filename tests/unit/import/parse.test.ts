import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { decodeText, parseSpreadsheet, uniqueHeaders } from '@/server/import/parse';

const bytes = (text: string, encoding: BufferEncoding = 'utf8') =>
  new Uint8Array(Buffer.from(text, encoding));

describe('parseSpreadsheet (CSV)', () => {
  it('lê CSV com vírgula', () => {
    const { headers, rows } = parseSpreadsheet(
      'a.csv',
      bytes('Nome,Telefone\nPadaria Real,11987654321\n'),
    );
    expect(headers).toEqual(['Nome', 'Telefone']);
    expect(rows).toEqual([{ Nome: 'Padaria Real', Telefone: '11987654321' }]);
  });

  it('detecta ponto e vírgula, tab e pipe', () => {
    for (const sep of [';', '\t', '|']) {
      const { headers } = parseSpreadsheet('a.csv', bytes(`Nome${sep}Telefone\nA${sep}1\n`));
      expect(headers).toEqual(['Nome', 'Telefone']);
    }
  });

  it('lê UTF-8 com BOM', () => {
    const { headers } = parseSpreadsheet('a.csv', bytes('\uFEFFNome;Cidade\nJoão;São Paulo\n'));
    expect(headers[0]).toBe('Nome');
  });

  it('detecta Latin-1 e preserva acentos', () => {
    const { rows } = parseSpreadsheet('a.csv', bytes('Nome;Cidade\nJoão;São Paulo\n', 'latin1'));
    expect(rows[0]).toEqual({ Nome: 'João', Cidade: 'São Paulo' });
  });

  it('respeita campos entre aspas com separador dentro', () => {
    const { rows } = parseSpreadsheet('a.csv', bytes('Nome,Endereço\n"Café, Bar",Rua A\n'));
    expect(rows[0].Nome).toBe('Café, Bar');
  });

  it('ignora linhas vazias e remove espaços', () => {
    const { rows } = parseSpreadsheet('a.csv', bytes('Nome,Tel\n  A  , 1 \n\n,\nB,2\n'));
    expect(rows).toEqual([
      { Nome: 'A', Tel: '1' },
      { Nome: 'B', Tel: '2' },
    ]);
  });

  it('completa linhas curtas', () => {
    const { rows } = parseSpreadsheet('a.csv', bytes('Nome,Tel,Cidade\nA,1\n'));
    expect(rows[0]).toEqual({ Nome: 'A', Tel: '1', Cidade: '' });
  });
});

describe('parseSpreadsheet (XLSX)', () => {
  function workbook(rows: unknown[][], bookType: XLSX.BookType) {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), 'Lista');
    return new Uint8Array(XLSX.write(book, { type: 'array', bookType }) as ArrayBuffer);
  }

  it.each([
    ['planilha.xlsx', 'xlsx'],
    ['planilha.xls', 'biff8'],
  ] as const)('lê %s e mantém telefone como texto', (name, bookType) => {
    const { headers, rows } = parseSpreadsheet(
      name,
      workbook(
        [
          ['Nome', 'Telefone'],
          ['Padaria', '(11) 98765-4321'],
        ],
        bookType,
      ),
    );
    expect(headers).toEqual(['Nome', 'Telefone']);
    expect(rows[0]).toEqual({ Nome: 'Padaria', Telefone: '(11) 98765-4321' });
  });
});

describe('validações', () => {
  it('rejeita formato, vazio e arquivo só com cabeçalho', () => {
    expect(() => parseSpreadsheet('a.pdf', bytes('x'))).toThrow(/Formato não suportado/);
    expect(() => parseSpreadsheet('a.csv', new Uint8Array())).toThrow(/vazio/);
    expect(() => parseSpreadsheet('a.csv', bytes('Nome,Tel\n'))).toThrow(/nenhuma linha/);
  });

  it('rejeita arquivo acima de 20 MB', () => {
    expect(() => parseSpreadsheet('a.csv', new Uint8Array(20 * 1024 * 1024 + 1))).toThrow(/20 MB/);
  });

  it('aceita extensão em maiúsculas', () => {
    expect(parseSpreadsheet('A.CSV', bytes('Nome,Tel\nA,1\n')).rows).toHaveLength(1);
  });
});

describe('helpers', () => {
  it('uniqueHeaders nomeia vazios e repetidos', () => {
    expect(uniqueHeaders(['Nome', '', 'Nome', ' Tel '])).toEqual([
      'Nome',
      'Coluna 2',
      'Nome (2)',
      'Tel',
    ]);
  });

  it('decodeText cai para Latin-1 quando não é UTF-8', () => {
    expect(decodeText(bytes('ação', 'latin1'))).toBe('ação');
    expect(decodeText(bytes('ação'))).toBe('ação');
  });
});
