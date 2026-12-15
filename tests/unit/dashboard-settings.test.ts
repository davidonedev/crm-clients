import { describe, expect, it } from 'vitest';
import { formatPercent, parsePeriod, percent, periodStart } from '@/lib/dashboard';
import { isTargetCategory, targetKeys } from '@/lib/score/target';
import { parseLines, settingsInputSchema } from '@/server/settings';
import { templateSchema } from '@/server/templates';

describe('período do painel', () => {
  it('lê o período e cai no padrão quando inválido', () => {
    expect(parsePeriod('7')).toBe('7');
    expect(parsePeriod('tudo')).toBe('tudo');
    expect(parsePeriod('xyz')).toBe('30');
    expect(parsePeriod(undefined)).toBe('30');
  });

  it('conta hoje como o primeiro dia e "tudo" não tem início', () => {
    const start = periodStart('7', new Date(2026, 2, 10, 15, 30));
    expect(start).toEqual(new Date(2026, 2, 4, 0, 0, 0, 0));
    expect(periodStart('tudo')).toBeNull();
  });

  it('calcula porcentagem sem dividir por zero', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(0, 0)).toBeNull();
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(50)).toBe('50%');
  });
});

describe('categorias-alvo', () => {
  it('compara sem acento, caixa ou espaços', () => {
    const targets = targetKeys(['Barbearia', ' Clínica  Médica ']);
    expect(isTargetCategory('barbearia', targets)).toBe(true);
    expect(isTargetCategory('Clinica medica', targets)).toBe(true);
    expect(isTargetCategory('Pizzaria', targets)).toBe(false);
    expect(isTargetCategory(null, targets)).toBe(false);
  });
});

describe('configurações', () => {
  it('parseLines remove vazias e repetidas', () => {
    expect(parseLines(' Padaria \n\npadaria\r\nClínica\n  ')).toEqual(['Padaria', 'Clínica']);
  });

  it('valida o limiar entre 0,30 e 0,95', () => {
    const base = { targetCategories: '', lostReasons: '', prospectStatuses: '' };
    expect(settingsInputSchema.safeParse({ ...base, similarityThreshold: 0.6 }).success).toBe(true);
    expect(settingsInputSchema.safeParse({ ...base, similarityThreshold: 0.1 }).success).toBe(
      false,
    );
    expect(settingsInputSchema.safeParse({ ...base, similarityThreshold: 1 }).success).toBe(false);
  });
});

describe('modelos de mensagem', () => {
  const ok = { name: 'Oi', channel: 'WHATSAPP', body: 'Olá {nome} de {cidade}' };
  it('aceita as variáveis conhecidas', () => {
    expect(templateSchema.safeParse(ok).success).toBe(true);
  });
  it('recusa variável desconhecida e campos vazios', () => {
    const bad = templateSchema.safeParse({ ...ok, body: 'Oi {nom}' });
    expect(bad.success).toBe(false);
    expect(templateSchema.safeParse({ ...ok, name: ' ' }).success).toBe(false);
    expect(templateSchema.safeParse({ ...ok, body: '' }).success).toBe(false);
  });
});
