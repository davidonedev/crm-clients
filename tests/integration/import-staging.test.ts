import { readFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/db/client';
import { getOwner } from '@/server/owner';
import { parseSpreadsheet } from '@/server/import/parse';
import { suggestMapping } from '@/server/import/mapping';
import { createBatch, processNextChunk, saveMapping } from '@/server/import/stage';
import { createSeedLeads, resetDb } from './helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function stageFixture(file: string, chunkSize?: number) {
  const sheet = parseSpreadsheet(file, new Uint8Array(readFileSync(`tests/fixtures/${file}`)));
  const owner = await getOwner(prisma);
  const batchId = await createBatch(prisma, { fileName: file, sheet, createdById: owner.id });
  await saveMapping(prisma, batchId, suggestMapping(sheet.headers));
  let progress = await processNextChunk(prisma, batchId, chunkSize);
  while (!progress.done) progress = await processNextChunk(prisma, batchId, chunkSize);
  const batch = await prisma.importBatch.findUniqueOrThrow({ where: { id: batchId } });
  const rows = await prisma.importRow.findMany({
    where: { batchId },
    orderBy: { rowNumber: 'asc' },
  });
  return { batch, rows };
}

describe('staging da importação', () => {
  it('planilha nova do Maps: tudo novo', async () => {
    await createSeedLeads();
    const { batch, rows } = await stageFixture('google-maps-novos.csv');
    expect(batch).toMatchObject({
      status: 'REVIEWING',
      totalRows: 30,
      newCount: 30,
      existingCount: 0,
    });
    expect(rows.every((r) => r.matchStatus === 'NEW' && r.decision === 'IMPORT')).toBe(true);
  });

  it('planilha com duplicados: cada caso cai no status certo', async () => {
    const leads = await createSeedLeads();
    const { batch, rows } = await stageFixture('lista-com-duplicados.csv');
    const status = rows.map((r) => r.matchStatus);

    expect(batch).toMatchObject({
      totalRows: 15,
      newCount: 5,
      existingCount: 4,
      possibleDupCount: 1,
      invalidCount: 2,
      inFileDupCount: 3,
    });
    // 1 existente + 3 repetidos (mesmo telefone em 4 formatos)
    expect(status.slice(0, 4)).toEqual([
      'EXISTING',
      'IN_FILE_DUPLICATE',
      'IN_FILE_DUPLICATE',
      'IN_FILE_DUPLICATE',
    ]);
    expect(rows[0].matchedLeadId).toBe(leads[0].id);
    expect(rows[1].matchedRowNumber).toBe(rows[0].rowNumber);
    // "Pizzaria do João LTDA" → possível duplicado, sem decisão padrão
    expect(rows[4]).toMatchObject({
      matchStatus: 'POSSIBLE_DUPLICATE',
      matchedLeadId: leads[0].id,
      decision: null,
    });
    expect(rows[4].matchScore).toBeGreaterThanOrEqual(0.6);
    // Não contatar e perdido aparecem como existentes; place_id casa mesmo com telefone novo
    expect(rows[5]).toMatchObject({ matchStatus: 'EXISTING', matchRule: 'PHONE' });
    expect(rows[7]).toMatchObject({ matchStatus: 'EXISTING', matchRule: 'PLACE_ID' });
    // Inválidas trazem o motivo
    expect(rows[8]).toMatchObject({ matchStatus: 'INVALID', invalidReason: 'Linha sem nome.' });
    expect(rows[9].invalidReason).toMatch(/telefone/i);
    // Decisões padrão
    expect(
      rows.filter((r) => r.matchStatus === 'EXISTING').every((r) => r.decision === 'SKIP'),
    ).toBe(true);
    expect(rows.filter((r) => r.matchStatus === 'NEW').every((r) => r.decision === 'IMPORT')).toBe(
      true,
    );
  });

  it('resultado é o mesmo com blocos pequenos (repetidos que cruzam blocos)', async () => {
    await createSeedLeads();
    const big = await stageFixture('lista-com-duplicados.csv');
    await resetDb();
    await createSeedLeads();
    const small = await stageFixture('lista-com-duplicados.csv', 2);
    expect(small.rows.map((r) => r.matchStatus)).toEqual(big.rows.map((r) => r.matchStatus));
    expect(small.batch).toMatchObject({ newCount: 5, existingCount: 4, inFileDupCount: 3 });
  });

  it('não processa sem mapeamento nem aceita mapeamento inválido', async () => {
    const sheet = parseSpreadsheet(
      'a.csv',
      new Uint8Array(Buffer.from('Nome,Tel\nA,11987654321\n')),
    );
    const owner = await getOwner(prisma);
    const batchId = await createBatch(prisma, { fileName: 'a.csv', sheet, createdById: owner.id });
    await expect(processNextChunk(prisma, batchId)).rejects.toThrow(/mapeamento/i);
    await expect(saveMapping(prisma, batchId, { phone: 'Tel' })).rejects.toThrow(/nome/i);
    await expect(saveMapping(prisma, batchId, { name: 'Nome' })).rejects.toThrow(/contato/i);
    await expect(saveMapping(prisma, 'inexistente', {})).rejects.toThrow(/não encontrada/i);
  });

  it('salva o mapeamento como modelo', async () => {
    const sheet = parseSpreadsheet(
      'a.csv',
      new Uint8Array(Buffer.from('Nome,Tel\nA,11987654321\n')),
    );
    const owner = await getOwner(prisma);
    const batchId = await createBatch(prisma, { fileName: 'a.csv', sheet, createdById: owner.id });
    await saveMapping(
      prisma,
      batchId,
      { name: 'Nome', phone: 'Tel' },
      { saveTemplateAs: 'Meu modelo' },
    );
    const template = await prisma.mappingTemplate.findFirstOrThrow();
    expect(template).toMatchObject({
      name: 'Meu modelo',
      columnMap: { name: 'Nome', phone: 'Tel' },
    });
    await expect(
      saveMapping(prisma, batchId, { name: 'Nome', phone: 'Tel' }),
    ).resolves.toBeUndefined();
  });

  it('1.000 linhas ficam prontas para revisão em menos de 10 s', async () => {
    await createSeedLeads();
    const lines = ['Nome,Telefone,Cidade'];
    for (let i = 0; i < 1000; i++)
      lines.push(`Loja ${i} Exemplo,(11) 9${String(80000000 + i)},São Paulo`);
    const sheet = parseSpreadsheet('mil.csv', new Uint8Array(Buffer.from(lines.join('\n'))));
    const owner = await getOwner(prisma);
    const started = performance.now();
    const batchId = await createBatch(prisma, {
      fileName: 'mil.csv',
      sheet,
      createdById: owner.id,
    });
    await saveMapping(prisma, batchId, suggestMapping(sheet.headers));
    let progress = await processNextChunk(prisma, batchId);
    while (!progress.done) progress = await processNextChunk(prisma, batchId);
    expect(performance.now() - started).toBeLessThan(10_000);
    expect((await prisma.importBatch.findUniqueOrThrow({ where: { id: batchId } })).totalRows).toBe(
      1000,
    );
  });
});
