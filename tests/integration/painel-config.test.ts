import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/db/client';
import { getDashboard } from '@/server/dashboard';
import { logInteraction } from '@/server/leads/interactions';
import { recalculateAllScores } from '@/server/leads/score';
import { changeStage } from '@/server/leads/stage';
import { getAppSettings, saveAppSettings } from '@/server/settings';
import { deleteTemplate, listTemplates, saveTemplate } from '@/server/templates';
import { createLead, createUser, resetDb } from './helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const tomorrow = () => new Date(Date.now() + 86_400_000);

describe('painel', () => {
  it('conta leads distintos por etapa do funil, cidade e categoria', async () => {
    const user = await createUser();
    const a = await createLead({ name: 'Alfa', city: 'Recife' });
    const b = await createLead({ name: 'Beta', city: 'Recife' });
    await createLead({ name: 'Gama', city: 'Olinda' });
    await prisma.lead.updateMany({ data: { category: 'Padaria' } });

    const base = { userId: user.id, channel: 'WHATSAPP' as const, nextFollowUpAt: tomorrow() };
    await logInteraction(prisma, { ...base, leadId: a.id, outcome: 'NO_ANSWER' });
    await logInteraction(prisma, { ...base, leadId: a.id, outcome: 'NO_ANSWER' });
    await logInteraction(prisma, { ...base, leadId: b.id, outcome: 'INTERESTED' });
    await changeStage(prisma, { leadId: b.id, userId: user.id, toStage: 'PROPOSAL_SENT' });
    await changeStage(prisma, { leadId: b.id, userId: user.id, toStage: 'WON' });

    const { totals, byCity, byCategory } = await getDashboard(prisma, null);
    expect(totals).toEqual({ imported: 3, contacted: 2, replied: 1, proposals: 1, won: 1 });
    expect(byCity.map((r) => [r.label, r.contacted])).toEqual([
      ['Recife', 2],
      ['Olinda', 0],
    ]);
    expect(byCategory).toHaveLength(1);
    expect(byCategory[0]).toMatchObject({ label: 'Padaria', imported: 3 });
  });

  it('respeita o início do período', async () => {
    await createLead({ name: 'Velho' });
    const future = new Date(Date.now() + 86_400_000);
    const { totals } = await getDashboard(prisma, future);
    expect(totals.imported).toBe(0);
  });

  it('agrupa leads sem cidade em "Sem informação"', async () => {
    const lead = await createLead({ name: 'Sem cidade' });
    await prisma.lead.update({ where: { id: lead.id }, data: { city: null } });
    const { byCity } = await getDashboard(prisma, null);
    expect(byCity[0].label).toBe('Sem informação');
  });
});

describe('configurações', () => {
  it('usa os padrões quando nada foi salvo', async () => {
    const settings = await getAppSettings(prisma);
    expect(settings.similarityThreshold).toBe(0.6);
    expect(settings.targetCategories).toEqual([]);
    expect(settings.lostReasons).toContain('Sem interesse');
  });

  it('salva e relê; só avisa de recálculo quando as categorias mudam', async () => {
    const input = {
      similarityThreshold: 0.7,
      targetCategories: 'Padaria\nClínica',
      lostReasons: 'Preço',
      prospectStatuses: 'Fechado',
    };
    expect((await saveAppSettings(prisma, input)).targetsChanged).toBe(true);
    expect(await getAppSettings(prisma)).toEqual({
      similarityThreshold: 0.7,
      targetCategories: ['Padaria', 'Clínica'],
      lostReasons: ['Preço'],
      prospectStatuses: ['Fechado'],
    });
    expect(
      (await saveAppSettings(prisma, { ...input, targetCategories: 'clinica\nPADARIA' }))
        .targetsChanged,
    ).toBe(false);
  });

  it('recalcula o score ao mudar as categorias-alvo', async () => {
    const lead = await createLead({ name: 'Padaria Alfa' });
    await prisma.lead.update({ where: { id: lead.id }, data: { category: 'Padaria', score: 30 } });
    await saveAppSettings(prisma, {
      similarityThreshold: 0.6,
      targetCategories: 'padaria',
      lostReasons: '',
      prospectStatuses: '',
    });
    expect(await recalculateAllScores(prisma)).toBe(1);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).score).toBe(40);
    expect(await recalculateAllScores(prisma)).toBe(0);
  });
});

describe('modelos', () => {
  it('cria, edita e exclui', async () => {
    await saveTemplate(prisma, null, { name: 'B', channel: 'WHATSAPP', body: 'Oi {nome}' });
    await saveTemplate(prisma, null, { name: 'A', channel: 'EMAIL', body: 'Olá' });
    const [first, second] = await listTemplates(prisma);
    expect([first.name, second.name]).toEqual(['A', 'B']);

    await saveTemplate(prisma, second.id, { name: 'B2', channel: 'WHATSAPP', body: 'Oi {cidade}' });
    expect((await listTemplates(prisma)).map((t) => t.name)).toEqual(['A', 'B2']);

    await deleteTemplate(prisma, first.id);
    expect(await listTemplates(prisma)).toHaveLength(1);
  });

  it('recusa variável desconhecida e id inexistente', async () => {
    await expect(
      saveTemplate(prisma, null, { name: 'X', channel: 'WHATSAPP', body: '{xyz}' }),
    ).rejects.toThrow(/Variável/);
    await expect(
      saveTemplate(prisma, 'nada', { name: 'X', channel: 'WHATSAPP', body: 'ok' }),
    ).rejects.toThrow(/não encontrado/);
  });
});
