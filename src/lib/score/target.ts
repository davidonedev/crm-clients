import { normalizeName } from '@/lib/normalize';

/** Categorias-alvo comparadas sem acento, caixa ou espaços extras ("Barbearia" = "barbearia "). */
export function targetKeys(categories: string[]): Set<string> {
  return new Set(categories.map((category) => normalizeName(category)).filter(Boolean));
}

export function isTargetCategory(category: string | null, targets: Set<string>): boolean {
  return category !== null && targets.has(normalizeName(category));
}
