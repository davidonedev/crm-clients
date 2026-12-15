import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/db/client';
import { parseLeadFilters } from '@/lib/lead-filters';
import { exportLeads, getFilterOptions, searchLeads } from '@/server/leads/list';
import { addTag } from '@/server/leads/tags';
import { createLead, createUser, resetDb } from './helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const filters = (params: Record<string, string>) => parseLeadFilters(params);
const names = async (params: Record<string, string>) =>
  (await searchLeads(prisma, filters(params))).leads.map((l) => l.name);

async function seed() {
  const a = await createLead({
    name: 'Barbearia Alfa',
    city: 'Recife',
    ids: { WHATSAPP: '+5581999990001' },
  });
  const b = await createLead({ name: 'Pizzaria Beta', city: 'Olinda', stage: 'CONTACTED' });
  const c = await createLead({ name: 'Clínica Gama', city: 'Recife', stage: 'WON' });
  await prisma.lead.update({ where: { id: a.id }, data: { score: 70, category: 'Barbearia' } });
  await prisma.lead.update({
    where: { id: b.id },
    data: { score: 40, category: 'Pizzaria', lastContactedAt: new Date() },
  });
  await prisma.lead.update({ where: { id: c.id }, data: { score: 10, category: 'Clínica' } });
  await addTag(prisma, a.id, 'quente');
  return { a, b, c };
}

describe('listagem de leads', () => {
  it('ordena por score e filtra por cidade, etapa, categoria e score mínimo', async () => {
    await seed();
    expect(await names({})).toEqual(['Barbearia Alfa', 'Pizzaria Beta', 'Clínica Gama']);
    expect(await names({ cidade: 'Recife' })).toEqual(['Barbearia Alfa', 'Clínica Gama']);
    expect(await names({ etapa: 'CONTACTED' })).toEqual(['Pizzaria Beta']);
    expect(await names({ categoria: 'Clínica' })).toEqual(['Clínica Gama']);
    expect(await names({ scoreMin: '40' })).toEqual(['Barbearia Alfa', 'Pizzaria Beta']);
  });

  it('busca por nome sem acento e combina filtros', async () => {
    await seed();
    expect(await names({ q: 'clinica' })).toEqual(['Clínica Gama']);
    expect(await names({ q: 'a', cidade: 'Olinda' })).toEqual(['Pizzaria Beta']);
  });

  it('filtra nunca contatados e por etiqueta', async () => {
    await seed();
    expect(await names({ nunca: '1' })).toEqual(['Barbearia Alfa', 'Clínica Gama']);
    expect(await names({ tag: 'quente' })).toEqual(['Barbearia Alfa']);
  });

  it('filtra por lote de importação', async () => {
    const { a } = await seed();
    const batch = await prisma.importBatch.create({
      data: {
        fileName: 'maps.csv',
        status: 'COMMITTED',
        createdBy: { connect: { id: (await createUser()).id } },
      },
    });
    await prisma.lead.update({ where: { id: a.id }, data: { importBatchId: batch.id } });
    expect(await names({ lote: batch.id })).toEqual(['Barbearia Alfa']);
  });

  it('pagina em blocos de 50 e limita a página pedida', async () => {
    await prisma.lead.createMany({
      data: Array.from({ length: 120 }, (_, i) => ({
        name: `Lead ${String(i).padStart(3, '0')}`,
        nameNormalized: `lead ${i}`,
      })),
    });
    const last = await searchLeads(prisma, filters({ pagina: '99' }));
    expect(last).toMatchObject({ total: 120, pageCount: 3, page: 3 });
    expect(last.leads).toHaveLength(20);
  });

  it('lista as opções dos filtros', async () => {
    await seed();
    const options = await getFilterOptions(prisma);
    expect(options.cities).toEqual(['Olinda', 'Recife']);
    expect(options.categories).toEqual(['Barbearia', 'Clínica', 'Pizzaria']);
    expect(options.tags).toEqual(['quente']);
  });

  it('exporta tudo o que o filtro pega, sem paginar', async () => {
    await seed();
    const rows = await exportLeads(prisma, filters({ cidade: 'Recife' }));
    expect(rows.map((r) => r.name)).toEqual(['Barbearia Alfa', 'Clínica Gama']);
  });
});
