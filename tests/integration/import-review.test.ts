import { readFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/db/client';
import { getOwner } from '@/server/owner';
import { suggestMapping } from '@/server/import/mapping';
import { parseSpreadsheet } from '@/server/import/parse';
import { getReviewPage, setDecisionForRows, setDecisionForTab } from '@/server/import/review';
import { createBatch, processNextChunk, saveMapping } from '@/server/import/stage';
import { createSeedLeads, createUser, resetDb } from './helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

async function stage() {
  const leads = await createSeedLeads();
  const user = await createUser();
  // Torna o lead 0 "já prospectado": 3 tentativas e perdido por falta de interesse.
  await prisma.interaction.createMany({
    data: [1, 2, 3].map(() => ({
      leadId: leads[0].id,
      userId: user.id,
      channel: 'WHATSAPP' as const,
      outcome: 'NO_ANSWER' as const,
    })),
  });
  await prisma.lead.update({
    where: { id: leads[0].id },
    data: { stage: 'LOST', lostReason: 'Sem interesse', lastContactedAt: new Date(2026, 2, 12) },
  });

  const file = 'lista-com-duplicados.csv';
  const sheet = parseSpreadsheet(file, new Uint8Array(readFileSync(`tests/fixtures/${file}`)));
  const owner = await getOwner(prisma);
  const batchId = await createBatch(prisma, { fileName: file, sheet, createdById: owner.id });
  await saveMapping(prisma, batchId, suggestMapping(sheet.headers));
  while (!(await processNextChunk(prisma, batchId)).done);
  return { batchId, leads };
}

describe('revisão da importação', () => {
  it('separa as abas e mostra o selo de "já prospectado"', async () => {
    const { batchId, leads } = await stage();
    const review = await getReviewPage(prisma, batchId, 'prospectados', 1);

    expect(review.tabCounts).toEqual({
      novos: 5,
      prospectados: 4,
      possiveis: 1,
      nunca: 0,
      invalidos: 2,
      repetidos: 3,
    });
    const first = review.rows[0];
    expect(first.lead).toMatchObject({
      id: leads[0].id,
      stage: 'LOST',
      interactionsCount: 3,
      alreadyProspected: true,
    });
    expect(first.allowed).toEqual(['SKIP', 'MERGE', 'REACTIVATE']);
    expect(review.plan).toMatchObject({ import: 5, pending: 1 });
  });

  it('possível duplicado traz a similaridade e exige decisão', async () => {
    const { batchId } = await stage();
    const { rows } = await getReviewPage(prisma, batchId, 'possiveis', 1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ decision: null, matchStatus: 'POSSIBLE_DUPLICATE' });
    expect(rows[0].matchScore).toBeGreaterThan(0.6);
    expect(rows[0].allowed).toContain('IMPORT_AS_NEW');
  });

  it('lead "Não contatar" não aceita mesclar nem reativar', async () => {
    const { batchId } = await stage();
    const { rows } = await getReviewPage(prisma, batchId, 'nunca', 1);
    const all = await prisma.importRow.findMany({
      where: { batchId, matchStatus: 'EXISTING' },
      include: { matchedLead: true },
    });
    const dnc = all.find((row) => row.matchedLead?.doNotContact)!;
    expect(rows).toHaveLength(0);

    const result = await setDecisionForRows(prisma, batchId, [dnc.id], 'REACTIVATE');
    expect(result).toEqual({ updated: 0, skipped: 1 });
    expect((await prisma.importRow.findUniqueOrThrow({ where: { id: dnc.id } })).decision).toBe(
      'SKIP',
    );
  });

  it('decide linhas escolhidas e a aba inteira, respeitando as regras', async () => {
    const { batchId } = await stage();
    const possible = await prisma.importRow.findFirstOrThrow({
      where: { batchId, matchStatus: 'POSSIBLE_DUPLICATE' },
    });
    expect(await setDecisionForRows(prisma, batchId, [possible.id], 'MERGE')).toEqual({
      updated: 1,
      skipped: 0,
    });
    expect(await setDecisionForRows(prisma, batchId, [possible.id], 'IMPORT')).toEqual({
      updated: 0,
      skipped: 1,
    });

    // Mesclar toda a aba "Já prospectados": o lead "Não contatar" fica de fora.
    const result = await setDecisionForTab(prisma, batchId, 'prospectados', 'MERGE');
    expect(result).toEqual({ updated: 3, skipped: 1 });
    const review = await getReviewPage(prisma, batchId, 'prospectados', 1);
    expect(review.plan).toMatchObject({ merge: 4, pending: 0 });

    // Ignorar todos os novos
    await setDecisionForTab(prisma, batchId, 'novos', 'SKIP');
    expect((await getReviewPage(prisma, batchId, 'novos', 1)).plan.import).toBe(0);
  });

  it('não altera lote que já saiu da revisão', async () => {
    const { batchId } = await stage();
    await prisma.importBatch.update({ where: { id: batchId }, data: { status: 'COMMITTED' } });
    await expect(setDecisionForTab(prisma, batchId, 'novos', 'SKIP')).rejects.toThrow(
      /não está mais em revisão/,
    );
    await expect(setDecisionForRows(prisma, 'inexistente', ['x'], 'SKIP')).rejects.toThrow(
      /não encontrada/,
    );
  });

  it('pagina: página fora do intervalo cai na última', async () => {
    const { batchId } = await stage();
    const review = await getReviewPage(prisma, batchId, 'novos', 99);
    expect(review.page).toBe(1);
    expect(review.pageCount).toBe(1);
  });
});
