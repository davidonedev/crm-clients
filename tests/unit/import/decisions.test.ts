import { describe, expect, it } from 'vitest';
import { allowedDecisions, isDecisionAllowed, summarizePlan } from '@/server/import/decisions';

const lead = (stage: 'NEW' | 'LOST', doNotContact = false) => ({ stage, doNotContact });

describe('allowedDecisions', () => {
  it('novo: importar ou ignorar', () => {
    expect(allowedDecisions({ matchStatus: 'NEW' })).toEqual(['IMPORT', 'SKIP']);
  });

  it('existente nunca contatado: sem reativar', () => {
    expect(allowedDecisions({ matchStatus: 'EXISTING', lead: lead('NEW') })).toEqual([
      'SKIP',
      'MERGE',
    ]);
  });

  it('existente já prospectado: pode reativar', () => {
    expect(allowedDecisions({ matchStatus: 'EXISTING', lead: lead('LOST') })).toEqual([
      'SKIP',
      'MERGE',
      'REACTIVATE',
    ]);
  });

  it('possível duplicado: pode importar como novo', () => {
    expect(allowedDecisions({ matchStatus: 'POSSIBLE_DUPLICATE', lead: lead('NEW') })).toContain(
      'IMPORT_AS_NEW',
    );
    expect(allowedDecisions({ matchStatus: 'EXISTING', lead: lead('LOST') })).not.toContain(
      'IMPORT_AS_NEW',
    );
  });

  it('"Não contatar" só pode ser ignorado, em qualquer situação', () => {
    for (const matchStatus of ['EXISTING', 'POSSIBLE_DUPLICATE'] as const) {
      expect(allowedDecisions({ matchStatus, lead: lead('LOST', true) })).toEqual(['SKIP']);
    }
    expect(
      isDecisionAllowed({ matchStatus: 'EXISTING', lead: lead('LOST', true) }, 'REACTIVATE'),
    ).toBe(false);
  });

  it('inválido e repetido só ignoram', () => {
    expect(allowedDecisions({ matchStatus: 'INVALID' })).toEqual(['SKIP']);
    expect(allowedDecisions({ matchStatus: 'IN_FILE_DUPLICATE' })).toEqual(['SKIP']);
  });
});

describe('summarizePlan', () => {
  it('agrupa por ação e conta pendentes', () => {
    expect(
      summarizePlan([
        { matchStatus: 'NEW', decision: 'IMPORT', count: 5 },
        { matchStatus: 'POSSIBLE_DUPLICATE', decision: 'IMPORT_AS_NEW', count: 2 },
        { matchStatus: 'POSSIBLE_DUPLICATE', decision: null, count: 3 },
        { matchStatus: 'EXISTING', decision: 'MERGE', count: 4 },
        { matchStatus: 'EXISTING', decision: 'REACTIVATE', count: 1 },
        { matchStatus: 'EXISTING', decision: 'SKIP', count: 6 },
        { matchStatus: 'INVALID', decision: null, count: 2 },
      ]),
    ).toEqual({ import: 7, merge: 4, reactivate: 1, skip: 8, pending: 3 });
  });
});
