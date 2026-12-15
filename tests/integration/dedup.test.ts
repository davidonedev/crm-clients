import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/db/client';
import { checkRows, loadLeadSummaries } from '@/server/dedup';
import { createLead, createUser, dedupRow, resetDb } from './helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe('regras exatas', () => {
  it.each([
    ['PLACE_ID', { PLACE_ID: 'ChIJabc' }, { PLACE_ID: 'ChIJabc' }],
    ['CNPJ', { CNPJ: '11222333000181' }, { CNPJ: '11222333000181' }],
    ['PHONE', { PHONE: '+5511987654321' }, { PHONE: '+5511987654321' }],
    ['PHONE', { WHATSAPP: '+5511987654321' }, { PHONE: '+5511987654321' }],
    ['PHONE', { PHONE: '+5511987654321' }, { WHATSAPP: '+5511987654321' }],
    ['INSTAGRAM', { INSTAGRAM: 'pizza_joao' }, { INSTAGRAM: 'pizza_joao' }],
    ['EMAIL', { EMAIL: 'a@b.com' }, { EMAIL: 'a@b.com' }],
  ] as const)('%s: reconhece o lead existente', async (rule, leadIds, rowIds) => {
    const lead = await createLead({ name: 'Padaria Real', ids: leadIds });
    const [result] = await checkRows(prisma, [dedupRow(1, 'Nome totalmente diferente', rowIds)], {
      threshold: 0.6,
    });
    expect(result).toMatchObject({
      matchStatus: 'EXISTING',
      matchedLeadId: lead.id,
      matchRule: rule,
      matchScore: 1,
    });
  });

  it('a regra de maior prioridade vence quando duas casam', async () => {
    const byPhone = await createLead({ name: 'A', ids: { PHONE: '+5511900000001' } });
    const byPlace = await createLead({ name: 'B', ids: { PLACE_ID: 'ChIJzzz' } });
    const [result] = await checkRows(
      prisma,
      [dedupRow(1, 'X', { PHONE: '+5511900000001', PLACE_ID: 'ChIJzzz' })],
      {
        threshold: 0.6,
      },
    );
    expect(result.matchedLeadId).toBe(byPlace.id);
    expect(result.matchedLeadId).not.toBe(byPhone.id);
    expect(result.matchRule).toBe('PLACE_ID');
  });

  it('o mesmo telefone em 4 escritas é o mesmo lead (via normalização)', async () => {
    const { normalizePhone } = await import('@/lib/normalize');
    const lead = await createLead({ name: 'Pizzaria do João', ids: { PHONE: '+5511987654321' } });
    const writes = ['(11) 98765-4321', '11987654321', '+55 11 98765 4321', '5511987654321'];
    const rows = writes.map((raw, i) =>
      dedupRow(i + 1, 'Pizzaria do João', { PHONE: normalizePhone(raw)! }),
    );
    // Cada linha isolada reconhece o lead existente.
    for (const row of rows) {
      const [result] = await checkRows(prisma, [row], { threshold: 0.6 });
      expect(result).toMatchObject({ matchStatus: 'EXISTING', matchedLeadId: lead.id });
    }
    // No mesmo lote, a primeira é o lead existente e as demais são repetidas na planilha.
    const batch = await checkRows(prisma, rows, { threshold: 0.6 });
    expect(batch.map((r) => r.matchStatus)).toEqual([
      'EXISTING',
      'IN_FILE_DUPLICATE',
      'IN_FILE_DUPLICATE',
      'IN_FILE_DUPLICATE',
    ]);
  });

  it('linha nova não casa com nada', async () => {
    await createLead({ name: 'Padaria Real', ids: { PHONE: '+5511900000001' } });
    const [result] = await checkRows(
      prisma,
      [dedupRow(1, 'Oficina Nova', { PHONE: '+5511988887777' })],
      { threshold: 0.6 },
    );
    expect(result).toEqual({ rowNumber: 1, matchStatus: 'NEW' });
  });
});

describe('similaridade de nome', () => {
  it('"Pizzaria do João LTDA" vs "Pizzaria do Joao" na mesma cidade → possível duplicado', async () => {
    const lead = await createLead({ name: 'Pizzaria do Joao', ids: { PHONE: '+5511900000001' } });
    const [result] = await checkRows(
      prisma,
      [dedupRow(1, 'Pizzaria do João LTDA', { PHONE: '+5511911112222' })],
      { threshold: 0.6 },
    );
    expect(result).toMatchObject({
      matchStatus: 'POSSIBLE_DUPLICATE',
      matchedLeadId: lead.id,
      matchRule: 'NAME_SIMILARITY',
    });
    expect(result.matchScore).toBeGreaterThanOrEqual(0.6);
  });

  it('cidade diferente não é duplicado', async () => {
    await createLead({
      name: 'Pizzaria do Joao',
      city: 'Campinas',
      ids: { PHONE: '+5519900000001' },
    });
    const [result] = await checkRows(
      prisma,
      [dedupRow(1, 'Pizzaria do João', { PHONE: '+5511911112222' })],
      { threshold: 0.6 },
    );
    expect(result.matchStatus).toBe('NEW');
  });

  it('compara cidade sem acento nem caixa', async () => {
    await createLead({
      name: 'Pizzaria do Joao',
      city: 'São Paulo',
      ids: { PHONE: '+5511900000001' },
    });
    const [result] = await checkRows(
      prisma,
      [dedupRow(1, 'Pizzaria do João', { PHONE: '+5511911112222' }, 'sao paulo')],
      { threshold: 0.6 },
    );
    expect(result.matchStatus).toBe('POSSIBLE_DUPLICATE');
  });

  it('linha sem cidade não passa por similaridade', async () => {
    await createLead({ name: 'Pizzaria do Joao', ids: { PHONE: '+5511900000001' } });
    const [result] = await checkRows(
      prisma,
      [dedupRow(1, 'Pizzaria do João', { PHONE: '+5511911112222' }, null)],
      { threshold: 0.6 },
    );
    expect(result.matchStatus).toBe('NEW');
  });

  it('respeita o limiar informado', async () => {
    await createLead({ name: 'Pizzaria Bom Gosto', ids: { PHONE: '+5511900000001' } });
    const row = dedupRow(1, 'Pizzaria Bom Sabor', { PHONE: '+5511911112222' });
    const loose = await checkRows(prisma, [row], { threshold: 0.3 });
    const strict = await checkRows(prisma, [row], { threshold: 0.9 });
    expect(loose[0].matchStatus).toBe('POSSIBLE_DUPLICATE');
    expect(strict[0].matchStatus).toBe('NEW');
  });

  it('lê o limiar de Configurações quando não informado', async () => {
    await createLead({ name: 'Pizzaria Bom Gosto', ids: { PHONE: '+5511900000001' } });
    const row = dedupRow(1, 'Pizzaria Bom Sabor', { PHONE: '+5511911112222' });
    expect((await checkRows(prisma, [row]))[0].matchStatus).toBe('NEW'); // padrão 0,6
    await prisma.appSetting.create({ data: { key: 'similarityThreshold', value: 0.3 } });
    expect((await checkRows(prisma, [row]))[0].matchStatus).toBe('POSSIBLE_DUPLICATE');
  });

  it('prefere o candidato mais parecido', async () => {
    await createLead({ name: 'Pizzaria Joao Pedro', ids: { PHONE: '+5511900000001' } });
    const best = await createLead({ name: 'Pizzaria do Joao', ids: { PHONE: '+5511900000002' } });
    const [result] = await checkRows(
      prisma,
      [dedupRow(1, 'Pizzaria do João', { PHONE: '+5511911112222' })],
      { threshold: 0.5 },
    );
    expect(result.matchedLeadId).toBe(best.id);
  });
});

describe('lote', () => {
  it('mistura de status em um só lote', async () => {
    const existing = await createLead({ name: 'Padaria Real', ids: { PHONE: '+5511900000001' } });
    await createLead({ name: 'Pizzaria do Joao', ids: { PHONE: '+5511900000002' } });
    const results = await checkRows(
      prisma,
      [
        dedupRow(1, 'Padaria Real', { PHONE: '+5511900000001' }),
        dedupRow(2, 'Pizzaria do João LTDA', { PHONE: '+5511933334444' }),
        dedupRow(3, 'Oficina Nova', { PHONE: '+5511955556666' }),
        dedupRow(4, 'Oficina Nova', { PHONE: '+5511955556666' }),
        dedupRow(5, '', { PHONE: '+5511977778888' }),
        dedupRow(6, 'Sem Contato', {}),
      ],
      { threshold: 0.6 },
    );
    expect(results.map((r) => r.matchStatus)).toEqual([
      'EXISTING',
      'POSSIBLE_DUPLICATE',
      'NEW',
      'IN_FILE_DUPLICATE',
      'INVALID',
      'INVALID',
    ]);
    expect(results[0].matchedLeadId).toBe(existing.id);
  });

  it('não faz uma consulta por linha', async () => {
    for (let i = 0; i < 20; i++)
      await createLead({
        name: `Negócio ${i}`,
        ids: { PHONE: `+55119000${String(i).padStart(5, '0')}` },
      });
    const findMany = vi.spyOn(prisma.leadIdentifier, 'findMany');
    const queryRaw = vi.spyOn(prisma, '$transaction');
    const rows = Array.from({ length: 200 }, (_, i) =>
      dedupRow(i + 1, `Outro ${i}`, { PHONE: `+55119100${String(i).padStart(5, '0')}` }),
    );
    await checkRows(prisma, rows, { threshold: 0.6 });
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(queryRaw).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });

  it('1.000 linhas contra 3.000 leads em poucos segundos', async () => {
    const leads = Array.from({ length: 3000 }, (_, i) => ({
      id: `perf${i}`,
      name: `Negócio ${i} Exemplo`,
      nameNormalized: `negocio ${i} exemplo`,
      city: 'São Paulo',
    }));
    await prisma.lead.createMany({ data: leads });
    await prisma.leadIdentifier.createMany({
      data: leads.map((lead, i) => ({
        leadId: lead.id,
        type: 'PHONE' as const,
        valueNormalized: `+55119${String(10000000 + i)}`,
      })),
    });
    const rows = Array.from({ length: 1000 }, (_, i) =>
      i % 2 === 0
        ? dedupRow(i + 1, `Negócio ${i} Exemplo`, { PHONE: `+55119${String(10000000 + i)}` })
        : dedupRow(i + 1, `Loja Inédita ${i}`, { PHONE: `+55118${String(10000000 + i)}` }),
    );
    const started = performance.now();
    const results = await checkRows(prisma, rows, { threshold: 0.6 });
    const elapsed = performance.now() - started;
    expect(results.filter((r) => r.matchStatus === 'EXISTING')).toHaveLength(500);
    expect(results.filter((r) => r.matchStatus === 'NEW')).toHaveLength(500);
    expect(elapsed).toBeLessThan(5000);
  });
});

describe('loadLeadSummaries', () => {
  it('resume etapa, tentativas e se já foi prospectado', async () => {
    const user = await createUser();
    const fresh = await createLead({ name: 'Nunca contatado' });
    const lost = await createLead({ name: 'Perdido', stage: 'LOST' });
    const tried = await createLead({ name: 'Só tentativa' });
    await prisma.interaction.createMany({
      data: [1, 2, 3].map(() => ({
        leadId: tried.id,
        userId: user.id,
        channel: 'WHATSAPP' as const,
        outcome: 'NO_ANSWER' as const,
      })),
    });
    const blocked = await createLead({
      name: 'Bloqueado',
      stage: 'DO_NOT_CONTACT',
      doNotContact: true,
    });

    const map = await loadLeadSummaries(prisma, [
      fresh.id,
      lost.id,
      tried.id,
      blocked.id,
      fresh.id,
    ]);
    expect(map.get(fresh.id)).toMatchObject({ alreadyProspected: false, interactionsCount: 0 });
    expect(map.get(lost.id)).toMatchObject({ alreadyProspected: true, stage: 'LOST' });
    expect(map.get(tried.id)).toMatchObject({ alreadyProspected: true, interactionsCount: 3 });
    expect(map.get(blocked.id)).toMatchObject({ doNotContact: true });
    expect(await loadLeadSummaries(prisma, [])).toEqual(new Map());
  });
});
