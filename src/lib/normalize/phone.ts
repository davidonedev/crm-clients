import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';

export type PhoneKind = 'mobile' | 'landline';

/** Separadores aceitos entre vários telefones na mesma célula: / ; , quebra de linha e " e ". */
const PHONE_SEPARATORS = /\s*(?:\/|;|,|\n|\r|\s+e\s+)\s*/i;

export function splitPhones(raw: string): string[] {
  return raw
    .split(PHONE_SEPARATORS)
    .map((part) => part.trim())
    .filter((part) => /\d/.test(part));
}

function normalizeBrazilian(raw: string): string | null {
  // 0800, 0300, 0500 e 0900 são números de serviço, não de contato direto.
  if (/^D*0(?:800|300|500|900)/.test(raw)) return null;
  let digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  // Com código do país: 55 + DDD + número (12 ou 13 dígitos). Nacional tem no máximo 11.
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  // Celular antigo com 8 dígitos (começa em 6–9) ganha o nono dígito.
  if (digits.length === 10 && /[6-9]/.test(digits[2])) {
    digits = `${digits.slice(0, 2)}9${digits.slice(2)}`;
  }
  if (digits.length !== 10 && digits.length !== 11) return null;
  const parsed = parsePhoneNumberFromString(`+55${digits}`);
  return parsed?.isValid() ? parsed.number : null;
}

/** Converte qualquer escrita de telefone para E.164 (+5511987654321) ou null se inválido. */
export function normalizePhone(raw: string, defaultCountry: CountryCode = 'BR'): string | null {
  if (!raw || !/\d/.test(raw)) return null;
  if (defaultCountry === 'BR') return normalizeBrazilian(raw);
  const parsed = parsePhoneNumberFromString(raw, defaultCountry);
  return parsed?.isValid() ? parsed.number : null;
}

/** Normaliza todos os telefones de uma célula, sem repetir e sem inválidos. */
export function normalizePhones(raw: string, defaultCountry: CountryCode = 'BR'): string[] {
  const result = splitPhones(raw)
    .map((part) => normalizePhone(part, defaultCountry))
    .filter((phone): phone is string => phone !== null);
  return [...new Set(result)];
}

export function phoneKind(e164: string): PhoneKind | null {
  const type = parsePhoneNumberFromString(e164)?.getType();
  if (type === 'MOBILE') return 'mobile';
  if (type === 'FIXED_LINE') return 'landline';
  if (type === 'FIXED_LINE_OR_MOBILE')
    return e164.startsWith('+55') && e164.length === 14 ? 'mobile' : 'landline';
  return null;
}
