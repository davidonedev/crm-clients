function checkDigit(base: string, weights: number[]): number {
  const sum = weights.reduce((acc, weight, i) => acc + Number(base[i]) * weight, 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** CNPJ com 14 dígitos e dígitos verificadores válidos, ou null. Recupera zeros perdidos no Excel. */
export function normalizeCnpj(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.length < 12 || digits.length > 14) return null;
  digits = digits.padStart(14, '0');
  if (/^(\d)\1{13}$/.test(digits)) return null;

  const first = checkDigit(digits, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = checkDigit(digits, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return first === Number(digits[12]) && second === Number(digits[13]) ? digits : null;
}
