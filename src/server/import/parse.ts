import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { UserError } from './errors';

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = ['.csv', '.xlsx', '.xls'] as const;

export interface ParsedSheet {
  headers: string[];
  rows: Record<string, string>[];
}

/** UTF-8 estrito; se o arquivo não for UTF-8 válido, assume Latin-1 (Windows-1252), comum em Excel brasileiro. */
export function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** Nomes de coluna únicos e sem vazios: "Telefone", "Telefone (2)", "Coluna 3". */
export function uniqueHeaders(raw: string[]): string[] {
  const seen = new Map<string, number>();
  return raw.map((header, index) => {
    const base = header.trim() || `Coluna ${index + 1}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base} (${count})`;
  });
}

function toRecords(headerRow: unknown[], dataRows: unknown[][]): ParsedSheet {
  const headers = uniqueHeaders(headerRow.map((cell) => String(cell ?? '')));
  const rows: Record<string, string>[] = [];
  for (const cells of dataRows) {
    const record: Record<string, string> = {};
    let hasValue = false;
    headers.forEach((header, i) => {
      const value = String(cells[i] ?? '').trim();
      record[header] = value;
      if (value) hasValue = true;
    });
    if (hasValue) rows.push(record);
  }
  return { headers, rows };
}

function parseCsv(bytes: Uint8Array): ParsedSheet {
  const result = Papa.parse<string[]>(decodeText(bytes), {
    delimiter: '',
    delimitersToGuess: [',', ';', '\t', '|'],
    skipEmptyLines: 'greedy',
  });
  const [headerRow, ...dataRows] = result.data;
  if (!headerRow) throw new UserError('O arquivo está vazio.');
  return toRecords(headerRow, dataRows);
}

function parseWorkbook(bytes: Uint8Array): ParsedSheet {
  const workbook = XLSX.read(bytes, { type: 'array', cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new UserError('A planilha não tem nenhuma aba.');
  // raw: false devolve o texto como aparece no Excel (telefones e CNPJ não viram notação científica).
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    raw: false,
    defval: '',
    blankrows: false,
  });
  const [headerRow, ...dataRows] = matrix;
  if (!headerRow) throw new UserError('A planilha está vazia.');
  return toRecords(headerRow, dataRows);
}

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot === -1 ? '' : fileName.slice(dot).toLowerCase();
}

/** Lê CSV, XLSX ou XLS. Lança UserError com mensagem em português para arquivos inválidos. */
export function parseSpreadsheet(fileName: string, bytes: Uint8Array): ParsedSheet {
  if (bytes.byteLength === 0) throw new UserError('O arquivo está vazio.');
  if (bytes.byteLength > MAX_FILE_BYTES) throw new UserError('O arquivo passa de 20 MB.');
  const extension = extensionOf(fileName);
  if (!(ACCEPTED_EXTENSIONS as readonly string[]).includes(extension)) {
    throw new UserError('Formato não suportado. Envie um arquivo .csv, .xlsx ou .xls.');
  }
  let sheet: ParsedSheet;
  try {
    sheet = extension === '.csv' ? parseCsv(bytes) : parseWorkbook(bytes);
  } catch (error) {
    if (error instanceof UserError) throw error;
    throw new UserError('Não consegui ler o arquivo. Confira se ele não está corrompido.');
  }
  if (sheet.rows.length === 0)
    throw new UserError('A planilha tem cabeçalho, mas nenhuma linha de dados.');
  return sheet;
}
