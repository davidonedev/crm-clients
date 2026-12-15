const CORPORATE_SUFFIX = /\s(?:ltda|me|mei|eireli|epp|s a|sa)$/;

/** minúsculas, sem acentos, sem pontuação, espaços colapsados e sem sufixos societários. */
export function normalizeName(raw: string): string {
  let name = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  let stripped = name.replace(CORPORATE_SUFFIX, '');
  while (stripped !== name && stripped.length > 0) {
    name = stripped;
    stripped = name.replace(CORPORATE_SUFFIX, '');
  }
  return name;
}
