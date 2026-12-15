import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/db/client';
import { parseLeadFilters } from '@/lib/lead-filters';
import { NO_STATUS, searchSheet } from '@/server/leads/list';
import { updateProspect } from '@/server/leads/prospect';
import { saveAppSettings } from '@/server/settings';
import { createLead, resetDb } from './helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const reload = (id: string) => prisma.lead.findUniqueOrThrow({ where: { id } });

describe('status e comentário da prospecção', () => {
  it('grava status da lista padrão e comentário; apara espaços', async () => {
    const lead = await createLead({ name: 'Padaria' });
    await updateProspect(prisma, lead.id, {
      status: 'Website fechado',
      comment: '  Fechou com agência  ',
    });
    expect(await reload(lead.id)).toMatchObject({
      prospectStatus: 'Website fechado',
      comment: 'Fechou com agência',
    });
  });

  it('atualizar só um campo não apaga o outro; null limpa', async () => {
    const lead = await createLead({ name: 'Padaria' });
    await updateProspect(prisma, lead.id, { status: 'Não quis o site', comment: 'caro' });
    await updateProspect(prisma, lead.id, { comment: 'muito caro' });
    expect(await reload(lead.id)).toMatchObject({
      prospectStatus: 'Não quis o site',
      comment: 'muito caro',
    });
    await updateProspect(prisma, lead.id, { status: null, comment: '' });
    expect(await reload(lead.id)).toMatchObject({ prospectStatus: null, comment: null });
  });

  it('recusa status fora da lista, mas mantém o atual se ele foi removido das configurações', async () => {
    const lead = await createLead({ name: 'Padaria' });
    await expect(updateProspect(prisma, lead.id, { status: 'Inventado' })).rejects.toThrow(
      /Status inválido/,
    );
    await updateProspect(prisma, lead.id, { status: 'Website fechado' });
    await saveAppSettings(prisma, {
      similarityThreshold: 0.6,
      targetCategories: '',
      lostReasons: '',
      prospectStatuses: 'Outro',
    });
    await expect(
      updateProspect(prisma, lead.id, { status: 'Website fechado', comment: 'ok' }),
    ).resolves.toBeUndefined();
    await expect(updateProspect(prisma, lead.id, { status: 'Outro' })).resolves.toBeUndefined();
  });

  it('recusa comentário gigante e lead inexistente', async () => {
    const lead = await createLead({ name: 'Padaria' });
    await expect(updateProspect(prisma, lead.id, { comment: 'x'.repeat(2001) })).rejects.toThrow(
      /passa de/,
    );
    await expect(updateProspect(prisma, 'nada', { status: null })).rejects.toThrow(
      /não encontrado/,
    );
  });

  it('a planilha filtra por status e por "sem status"', async () => {
    const a = await createLead({ name: 'Alfa' });
    await createLead({ name: 'Beta' });
    await updateProspect(prisma, a.id, { status: 'Não consegui contato', comment: 'sem resposta' });
    const names = async (status: string) =>
      (await searchSheet(prisma, parseLeadFilters({ status }))).leads.map((l) => l.name);
    expect(await names('Não consegui contato')).toEqual(['Alfa']);
    expect(await names(NO_STATUS)).toEqual(['Beta']);
    const row = (await searchSheet(prisma, parseLeadFilters({}))).leads.find(
      (l) => l.name === 'Alfa',
    );
    expect(row).toMatchObject({ prospectStatus: 'Não consegui contato', comment: 'sem resposta' });
  });
});
