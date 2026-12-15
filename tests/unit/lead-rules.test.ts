import { describe, expect, it } from 'vitest';
import { renderTemplate } from '@/lib/message-template';
import { validateStageChange } from '@/lib/stage-rules';
import { buildTimeline } from '@/lib/timeline';
import { nextStageAfterInteraction } from '@/server/leads/interactions';
import { blockType, hashIdentifier, isBlockable } from '@/server/lgpd/blocklist';

const date = new Date(2026, 5, 1);

describe('validateStageChange', () => {
  it('exige motivo ao marcar como perdido', () => {
    expect(validateStageChange({ from: 'CONTACTED', to: 'LOST' })).toMatch(/motivo/i);
    expect(validateStageChange({ from: 'CONTACTED', to: 'LOST', lostReason: '   ' })).toMatch(
      /motivo/i,
    );
    expect(
      validateStageChange({ from: 'CONTACTED', to: 'LOST', lostReason: 'Sem interesse' }),
    ).toBeNull();
  });

  it('exige follow-up ao sair de NEW para etapa em andamento', () => {
    expect(validateStageChange({ from: 'NEW', to: 'CONTACTED' })).toMatch(/follow-up/i);
    expect(validateStageChange({ from: 'NEW', to: 'CONTACTED', nextFollowUpAt: date })).toBeNull();
    expect(validateStageChange({ from: 'NEW', to: 'INTERESTED' })).toMatch(/follow-up/i);
  });

  it('não exige follow-up ao ganhar, perder ou voltar para NEW', () => {
    expect(validateStageChange({ from: 'NEW', to: 'WON' })).toBeNull();
    expect(validateStageChange({ from: 'NEW', to: 'LOST', lostReason: 'x' })).toBeNull();
    expect(validateStageChange({ from: 'CONTACTED', to: 'NEW' })).toBeNull();
  });

  it('não permite mesma etapa nem sair de "Não contatar"', () => {
    expect(validateStageChange({ from: 'NEW', to: 'NEW' })).toMatch(/já está/);
    expect(validateStageChange({ from: 'DO_NOT_CONTACT', to: 'NEW' })).toMatch(/bloqueio/);
  });
});

describe('nextStageAfterInteraction', () => {
  it.each([
    ['NEW', 'NO_ANSWER', 'CONTACTED'],
    ['NEW', 'INVALID_NUMBER', 'CONTACTED'],
    ['NEW', 'REPLIED', 'REPLIED'],
    ['NEW', 'INTERESTED', 'INTERESTED'],
    ['CONTACTED', 'REPLIED', 'REPLIED'],
    ['CONTACTED', 'NO_ANSWER', 'CONTACTED'],
    ['REPLIED', 'INTERESTED', 'INTERESTED'],
    ['INTERESTED', 'NO_ANSWER', 'INTERESTED'],
    ['PROPOSAL_SENT', 'REPLIED', 'PROPOSAL_SENT'],
    ['LOST', 'REPLIED', 'LOST'],
  ] as const)('%s + %s → %s (nunca recua)', (stage, outcome, expected) => {
    expect(nextStageAfterInteraction(stage, outcome)).toBe(expected);
  });
});

describe('renderTemplate', () => {
  const vars = { nome: 'Padaria Real', cidade: 'Campinas', categoria: null };
  it('preenche as variáveis conhecidas', () => {
    expect(renderTemplate('Oi, {nome}! {cidade}/{categoria}.', vars)).toBe(
      'Oi, Padaria Real! Campinas/.',
    );
  });
  it('mantém variáveis desconhecidas e repete as repetidas', () => {
    expect(renderTemplate('{nome} {preco} {nome}', vars)).toBe('Padaria Real {preco} Padaria Real');
  });
});

describe('buildTimeline', () => {
  it('ordena do mais recente para o mais antigo e rotula cada item', () => {
    const items = buildTimeline({
      interactions: [
        {
          createdAt: new Date(2026, 0, 3),
          channel: 'WHATSAPP',
          outcome: 'NO_ANSWER',
          notes: 'Caixa postal',
        },
      ],
      stageChanges: [{ createdAt: new Date(2026, 0, 4), fromStage: 'NEW', toStage: 'CONTACTED' }],
      sources: [{ seenAt: new Date(2026, 0, 1), fileName: 'lista.csv' }],
    });
    expect(items.map((i) => i.kind)).toEqual(['stage', 'interaction', 'import']);
    expect(items[0].title).toBe('Etapa: Novo → Contatado');
    expect(items[1]).toMatchObject({ title: 'WhatsApp · Sem resposta', detail: 'Caixa postal' });
    expect(items[2].detail).toBe('lista.csv');
  });

  it('lista vazia', () => {
    expect(buildTimeline({ interactions: [], stageChanges: [], sources: [] })).toEqual([]);
  });
});

describe('blocklist', () => {
  it('telefone e WhatsApp geram o mesmo hash; valores diferentes, hashes diferentes', () => {
    expect(hashIdentifier('PHONE', '+5511987654321')).toBe(
      hashIdentifier('WHATSAPP', '+5511987654321'),
    );
    expect(hashIdentifier('PHONE', '+5511987654321')).not.toBe(
      hashIdentifier('PHONE', '+5511987654322'),
    );
    expect(hashIdentifier('PHONE', 'x')).toMatch(/^[0-9a-f]{64}$/);
  });
  it('place_id não entra na lista; WhatsApp vira telefone', () => {
    expect(isBlockable('PLACE_ID')).toBe(false);
    expect(isBlockable('EMAIL')).toBe(true);
    expect(blockType('WHATSAPP')).toBe('PHONE');
  });
});
