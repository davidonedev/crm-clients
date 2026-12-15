import { describe, expect, it } from 'vitest';
import { groupByStage, isDraggableStage, planMove } from '@/lib/kanban';

describe('planMove', () => {
  it('não faz nada ao soltar na mesma coluna', () => {
    expect(planMove('CONTACTED', 'CONTACTED')).toEqual({ kind: 'none' });
  });

  it('pede motivo ao perder', () => {
    expect(planMove('INTERESTED', 'LOST')).toEqual({ kind: 'ask-reason' });
    expect(planMove('NEW', 'LOST')).toEqual({ kind: 'ask-reason' });
  });

  it('pede data ao sair de Novo para etapa em andamento', () => {
    expect(planMove('NEW', 'CONTACTED')).toEqual({ kind: 'ask-date' });
    expect(planMove('NEW', 'PROPOSAL_SENT')).toEqual({ kind: 'ask-date' });
  });

  it('move direto entre etapas em andamento e ao ganhar', () => {
    expect(planMove('CONTACTED', 'REPLIED')).toEqual({ kind: 'direct' });
    expect(planMove('PROPOSAL_SENT', 'WON')).toEqual({ kind: 'direct' });
    expect(planMove('NEW', 'WON')).toEqual({ kind: 'direct' });
  });

  it('bloqueia entrar e sair de "Não contatar"', () => {
    expect(planMove('NEW', 'DO_NOT_CONTACT').kind).toBe('blocked');
    expect(planMove('DO_NOT_CONTACT', 'NEW').kind).toBe('blocked');
  });
});

describe('isDraggableStage', () => {
  it('só "Não contatar" fica parado', () => {
    expect(isDraggableStage('DO_NOT_CONTACT')).toBe(false);
    expect(isDraggableStage('NEW')).toBe(true);
  });
});

describe('groupByStage', () => {
  it('agrupa mantendo a ordem e cria todas as colunas', () => {
    const grouped = groupByStage([
      { id: 'a', stage: 'NEW' as const },
      { id: 'b', stage: 'WON' as const },
      { id: 'c', stage: 'NEW' as const },
    ]);
    expect(grouped.NEW.map((l) => l.id)).toEqual(['a', 'c']);
    expect(grouped.WON.map((l) => l.id)).toEqual(['b']);
    expect(grouped.LOST).toEqual([]);
  });
});
