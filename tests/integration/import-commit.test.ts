import { readFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/db/client';
import { commitBatch, undoBatch } from '@/server/import/commit';
import { suggestMapping } from '@/server/import/mapping';
import { parseSpreadsheet } from '@/server/import/parse';
import { setDecisionForRows, setDecisionForTab } from '@/server/import/review';
import { createBatch, processNextChunk, saveMapping } from '@/server/import/stage';
import { getOwner } from '@/server/owner';
import { createLead, createSeedLeads, createUser, resetDb } from './helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function importFile(file: string) {
  const sheet = parseSpreadsheet(file, new Uint8Array(readFileSync(`tests/fixtures/${file}`)));
  const owner = await getOwner(prisma);
  const batchId = await createBatch(prisma, { fileName: file, sheet, createdById: owner.id });
  await saveMapping(prisma, batchId, suggestMapping(sheet.headers));
  while (!(await processNextChunk(prisma, batchId)).done);
  return batchId;
}

describe('confirmar importação', () => {
  it('cria leads novos com chaves, origem e score', async () => {
    const batchId = await importFile('google-maps-novos.csv');
    const result = await commitBatch(prisma, batchId);
    expect(result).toEqual({ created: 30, merged: 0, reactivated: 0, blocked: 0 });

    const batch = await prisma.importBatch.findUniqueOrThrow({ where: { id: batchId } });
    expect(batch).toMatchObject({ status: 'COMMITTED', createdCount: 30 });
    expect(batch.committedAt).not.toBeNull();

    const leads = await prisma.lead.findMany({ include: { identifiers: true, sources: true } });
    expect(leads).toHaveLength(30);
    const lead = leads[0];
    expect(lead).toMatchObject({
      stage: 'NEW',
      importBatchId: batchId,
      nameNormalized: expect.any(String),
    });
    expect(lead.score).toBeGreaterThan(0);
    expect(lead.identifiers.map((i) => i.type).sort()).toEqual(['PHONE', 'PLACE_ID', 'WHATSAPP']);
    expect(lead.sources).toHaveLength(1);
  });

  it('critério 2: reimportar a MESMA planilha não traz nenhum lead como novo', async () => {
    await commitBatch(prisma, await importFile('google-maps-novos.csv'));
    const second = await importFile('google-maps-novos.csv');
    const batch = await prisma.importBatch.findUniqueOrThrow({ where: { id: second } });
    expect(batch).toMatchObject({
      totalRows: 30,
      newCount: 0,
      existingCount: 30,
      possibleDupCount: 0,
    });
    // Nada importável por padrão: confirmar não cria ninguém.
    expect(await commitBatch(prisma, second)).toMatchObject({ created: 0 });
    expect(await prisma.lead.count()).toBe(30);
  });

  it('exige decisão nos possíveis duplicados', async () => {
    await createSeedLeads();
    const batchId = await importFile('lista-com-duplicados.csv');
    await expect(commitBatch(prisma, batchId)).rejects.toThrow(/1 possível duplicado sem decisão/);
    expect(await prisma.lead.count()).toBe(50);
    expect((await prisma.importBatch.findUniqueOrThrow({ where: { id: batchId } })).status).toBe(
      'REVIEWING',
    );
  });

  it('importar como novo, mesclar e reativar na mesma planilha', async () => {
    const leads = await createSeedLeads();
    await prisma.lead.update({
      where: { id: leads[0].id },
      data: { category: null, instagram: null, stage: 'LOST', lostReason: 'Sem interesse' },
    });
    const batchId = await importFile('lista-com-duplicados.csv');

    const rows = await prisma.importRow.findMany({
      where: { batchId },
      orderBy: { rowNumber: 'asc' },
    });
    const [existingRow, , , , possible, , lostRow] = rows;
    await setDecisionForRows(prisma, batchId, [possible.id], 'IMPORT_AS_NEW');
    await setDecisionForRows(prisma, batchId, [existingRow.id], 'REACTIVATE'); // lead 0: perdido → volta para NEW
    await setDecisionForRows(prisma, batchId, [lostRow.id], 'MERGE');

    const result = await commitBatch(prisma, batchId);
    expect(result).toEqual({ created: 6, merged: 1, reactivated: 1, blocked: 0 });

    const reactivated = await prisma.lead.findUniqueOrThrow({
      where: { id: leads[0].id },
      include: { stageHistory: true, sources: true },
    });
    expect(reactivated).toMatchObject({ stage: 'NEW', lostReason: null, category: 'Pizzaria' });
    expect(reactivated.stageHistory).toMatchObject([{ fromStage: 'LOST', toStage: 'NEW' }]);
    expect(reactivated.sources.map((s) => s.batchId)).toContain(batchId);
    expect(await prisma.lead.count()).toBe(56);
  });

  it('mesclar só preenche campos vazios e acrescenta chaves', async () => {
    const lead = await createLead({ name: 'Pizzaria do Joao', ids: { PHONE: '+5511987654321' } });
    await prisma.lead.update({ where: { id: lead.id }, data: { category: 'Italiana' } });
    const batchId = await importFile('lista-com-duplicados.csv');
    const row = await prisma.importRow.findFirstOrThrow({ where: { batchId, rowNumber: 2 } });
    expect(row.matchedLeadId).toBe(lead.id);

    await setDecisionForRows(prisma, batchId, [row.id], 'MERGE');
    await setDecisionForTab(prisma, batchId, 'possiveis', 'SKIP');
    await commitBatch(prisma, batchId);

    const merged = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(merged.category).toBe('Italiana'); // não sobrescreve
    expect(merged.city).toBe('São Paulo'); // preenchido
  });

  it('critério 5: "Não contatar" nunca volta para a base, nem por decisão forçada no banco', async () => {
    const leads = await createSeedLeads();
    const dnc = leads.find((lead) => lead.doNotContact)!;
    const batchId = await importFile('lista-com-duplicados.csv');
    const row = await prisma.importRow.findFirstOrThrow({
      where: { batchId, matchedLeadId: dnc.id },
    });
    expect(await setDecisionForRows(prisma, batchId, [row.id], 'REACTIVATE')).toEqual({
      updated: 0,
      skipped: 1,
    });

    // Mesmo adulterando a decisão direto no banco, o commit revalida e bloqueia.
    await prisma.importRow.update({ where: { id: row.id }, data: { decision: 'REACTIVATE' } });
    await setDecisionForTab(prisma, batchId, 'possiveis', 'SKIP');
    const result = await commitBatch(prisma, batchId);
    expect(result.blocked).toBe(1);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: dnc.id } })).toMatchObject({
      doNotContact: true,
      stage: 'DO_NOT_CONTACT',
    });
  });

  it('não confirma duas vezes', async () => {
    const batchId = await importFile('google-maps-novos.csv');
    await commitBatch(prisma, batchId);
    await expect(commitBatch(prisma, batchId)).rejects.toThrow(/já foi confirmada/);
  });

  it('1.000 linhas são gravadas em poucos segundos', async () => {
    const lines = ['Nome,Telefone,Cidade'];
    for (let i = 0; i < 1000; i++)
      lines.push(`Loja ${i} Exemplo,(11) 9${String(80000000 + i)},São Paulo`);
    const sheet = parseSpreadsheet('mil.csv', new Uint8Array(Buffer.from(lines.join('\n'))));
    const owner = await getOwner(prisma);
    const batchId = await createBatch(prisma, {
      fileName: 'mil.csv',
      sheet,
      createdById: owner.id,
    });
    await saveMapping(prisma, batchId, suggestMapping(sheet.headers));
    while (!(await processNextChunk(prisma, batchId)).done);
    const started = performance.now();
    await commitBatch(prisma, batchId);
    expect(performance.now() - started).toBeLessThan(10_000);
    expect(await prisma.lead.count()).toBe(1000);
  });
});

describe('desfazer lote', () => {
  it('critério 6: remove só o que o lote criou e que não tem interações', async () => {
    const user = await createUser();
    const untouched = await createLead({
      name: 'Antigo sem lote',
      ids: { PHONE: '+5511900000009' },
    });
    const batchId = await importFile('google-maps-novos.csv');
    await commitBatch(prisma, batchId);

    // Dois dos leads criados já receberam contato.
    const created = await prisma.lead.findMany({ where: { importBatchId: batchId }, take: 2 });
    for (const lead of created) {
      await prisma.interaction.create({
        data: { leadId: lead.id, userId: user.id, channel: 'WHATSAPP', outcome: 'NO_ANSWER' },
      });
    }

    const result = await undoBatch(prisma, batchId);
    expect(result).toEqual({ removed: 28, kept: 2 });
    expect(await prisma.lead.count()).toBe(3); // 2 trabalhados + 1 antigo
    expect(await prisma.lead.findUnique({ where: { id: untouched.id } })).not.toBeNull();
    expect(
      await prisma.leadIdentifier.count({ where: { lead: { importBatchId: batchId } } }),
    ).toBeGreaterThan(0);
    expect((await prisma.importBatch.findUniqueOrThrow({ where: { id: batchId } })).status).toBe(
      'UNDONE',
    );
    expect(await prisma.leadSource.count({ where: { batchId } })).toBe(0);
  });

  it('não mexe em leads mesclados e só desfaz lote confirmado', async () => {
    const leads = await createSeedLeads();
    const batchId = await importFile('lista-com-duplicados.csv');
    await expect(undoBatch(prisma, batchId)).rejects.toThrow(/já confirmada/);
    await setDecisionForTab(prisma, batchId, 'possiveis', 'SKIP');
    await setDecisionForTab(prisma, batchId, 'prospectados', 'MERGE');
    await commitBatch(prisma, batchId);
    const result = await undoBatch(prisma, batchId);
    expect(result).toEqual({ removed: 5, kept: 0 });
    expect(await prisma.lead.count()).toBe(leads.length);
    await expect(undoBatch(prisma, batchId)).rejects.toThrow(/já confirmada/);
  });

  it('reimportar depois de desfazer volta a mostrar tudo como novo', async () => {
    const batchId = await importFile('google-maps-novos.csv');
    await commitBatch(prisma, batchId);
    await undoBatch(prisma, batchId);
    const again = await importFile('google-maps-novos.csv');
    expect(await prisma.importBatch.findUniqueOrThrow({ where: { id: again } })).toMatchObject({
      newCount: 30,
      existingCount: 0,
    });
  });
});
