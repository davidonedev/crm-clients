import { describe, expect, it } from 'vitest';
import { pluralize } from '@/lib/format';
import { leadBadge } from '@/lib/lead-badge';

const base = {
  stage: 'LOST' as const,
  lostReason: 'Sem interesse',
  doNotContact: false,
  lastContactedAt: new Date(2026, 2, 12),
  interactionsCount: 3,
  alreadyProspected: true,
};

describe('leadBadge', () => {
  it('mostra data, etapa com motivo e tentativas', () => {
    expect(leadBadge(base)).toEqual({
      text: 'Já prospectado em 12/03/2026 · Perdido (sem interesse) · 3 tentativas',
      tone: 'warning',
    });
  });

  it('singular e sem motivo', () => {
    expect(
      leadBadge({ ...base, stage: 'CONTACTED', lostReason: null, interactionsCount: 1 }).text,
    ).toBe('Já prospectado em 12/03/2026 · Contatado · 1 tentativa');
  });

  it('prospectado por etapa, sem interações nem data', () => {
    expect(
      leadBadge({ ...base, lastContactedAt: null, interactionsCount: 0, stage: 'INTERESTED' }).text,
    ).toBe('Já prospectado · Interessado');
  });

  it('nunca contatado', () => {
    expect(
      leadBadge({ ...base, stage: 'NEW', interactionsCount: 0, alreadyProspected: false }),
    ).toEqual({
      text: 'Já na base · nunca contatado',
      tone: 'neutral',
    });
  });

  it('não contatar sobrepõe tudo', () => {
    expect(leadBadge({ ...base, doNotContact: true }).tone).toBe('danger');
  });
});

describe('pluralize', () => {
  it('singular e plural', () => {
    expect(pluralize(1, 'tentativa', 'tentativas')).toBe('1 tentativa');
    expect(pluralize(0, 'tentativa', 'tentativas')).toBe('0 tentativas');
    expect(pluralize(2, 'tentativa', 'tentativas')).toBe('2 tentativas');
  });
});
