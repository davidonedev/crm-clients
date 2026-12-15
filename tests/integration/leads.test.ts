import { readFileSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/db/client';
import { getLeadDetail } from '@/server/leads/detail';
import { eraseLeadData } from '@/server/leads/erase';
import { logInteraction } from '@/server/leads/interactions';
import { changeStage, setDoNotContact } from '@/server/leads/stage';
import { addTag, removeTag } from '@/server/leads/tags';
import { suggestMapping } from '@/server/import/mapping';
import { parseSpreadsheet } from '@/server/import/parse';
import { createBatch, processNextChunk, saveMapping } from '@/server/import/stage';
import { getOwner } from '@/server/owner';
import { createLead, createUser, resetDb } from './helpers';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000);

describe('registrar tentativa', () => {
  it('avança de NEW para CONTACTED, grava datas, follow-up e histórico', async () => {
    const user = await createUser();
    const lead = await createLead({ name: 'Padaria', ids: { WHATSAPP: '+5511987654321' } });
    const next = tomorrow();
    await logInteraction(prisma, {
      leadId: lead.id,
      userId: user.id,
      channel: 'WHATSAPP',
      outcome: 'NO_ANSWER',
      notes: ' ligou ',
      nextFollowUpAt: next,
    });

    const updated = await prisma.lead.findUniqueOrThrow({
      where: { id: lead.id },
      include: { interactions: true, stageHistory: true },
    });
    expect(updated).toMatchObject({ stage: 'CONTACTED', nextFollowUpAt: next });
    expect(updated.firstContactedAt).not.toBeNull();
    expect(updated.lastContactedAt).not.toBeNull();
    expect(updated.interactions).toMatchObject([{ notes: 'ligou', outcome: 'NO_ANSWER' }]);
    expect(updated.stageHistory).toMatchObject([{ fromStage: 'NEW', toStage: 'CONTACTED' }]);
  });

  it('exige follow-up ao sair de NEW e não grava nada se faltar', async () => {
    const user = await createUser();
    const lead = await createLead({ name: 'Padaria' });
    await expect(
      logInteraction(prisma, {
        leadId: lead.id,
        userId: user.id,
        channel: 'CALL',
        outcome: 'NO_ANSWER',
      }),
    ).rejects.toThrow(/follow-up/);
    expect(await prisma.interaction.count()).toBe(0);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).stage).toBe('NEW');
  });

  it('mantém o primeiro contato nas tentativas seguintes e não pede follow-up de novo', async () => {
    const user = await createUser();
    const lead = await createLead({ name: 'Padaria' });
    await logInteraction(prisma, {
      leadId: lead.id,
      userId: user.id,
      channel: 'CALL',
      outcome: 'NO_ANSWER',
      nextFollowUpAt: tomorrow(),
    });
    const first = (await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } }))
      .firstContactedAt;
    await logInteraction(prisma, {
      leadId: lead.id,
      userId: user.id,
      channel: 'WHATSAPP',
      outcome: 'REPLIED',
    });
    const after = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(after.stage).toBe('REPLIED');
    expect(after.firstContactedAt).toEqual(first);
    expect(await prisma.interaction.count({ where: { leadId: lead.id } })).toBe(2);
  });

  it('lead "Não contatar" não recebe tentativas', async () => {
    const user = await createUser();
    const lead = await createLead({
      name: 'Bloqueado',
      stage: 'DO_NOT_CONTACT',
      doNotContact: true,
    });
    await expect(
      logInteraction(prisma, {
        leadId: lead.id,
        userId: user.id,
        channel: 'CALL',
        outcome: 'NO_ANSWER',
        nextFollowUpAt: tomorrow(),
      }),
    ).rejects.toThrow(/Não contatar/);
  });
});

describe('mudar etapa', () => {
  it('perdido exige motivo e limpa o follow-up', async () => {
    const user = await createUser();
    const lead = await createLead({ name: 'Padaria', stage: 'CONTACTED' });
    await prisma.lead.update({ where: { id: lead.id }, data: { nextFollowUpAt: tomorrow() } });
    await expect(
      changeStage(prisma, { leadId: lead.id, userId: user.id, toStage: 'LOST' }),
    ).rejects.toThrow(/motivo/i);
    await changeStage(prisma, {
      leadId: lead.id,
      userId: user.id,
      toStage: 'LOST',
      lostReason: ' Sem interesse ',
    });
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({
      stage: 'LOST',
      lostReason: 'Sem interesse',
      nextFollowUpAt: null,
    });
  });

  it('sair de NEW exige data; com data, grava e registra histórico', async () => {
    const user = await createUser();
    const lead = await createLead({ name: 'Padaria' });
    await expect(
      changeStage(prisma, { leadId: lead.id, userId: user.id, toStage: 'INTERESTED' }),
    ).rejects.toThrow(/follow-up/);
    const when = tomorrow();
    await changeStage(prisma, {
      leadId: lead.id,
      userId: user.id,
      toStage: 'INTERESTED',
      nextFollowUpAt: when,
    });
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({
      stage: 'INTERESTED',
      nextFollowUpAt: when,
    });
    expect(await prisma.stageHistory.count({ where: { leadId: lead.id } })).toBe(1);
  });

  it('mover para "Não contatar" bloqueia o lead', async () => {
    const user = await createUser();
    const lead = await createLead({ name: 'Padaria', stage: 'CONTACTED' });
    await changeStage(prisma, { leadId: lead.id, userId: user.id, toStage: 'DO_NOT_CONTACT' });
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({
      doNotContact: true,
      stage: 'DO_NOT_CONTACT',
    });
  });
});

describe('Não contatar', () => {
  it('bloqueia, tira das filas, derruba o score e permite desbloquear', async () => {
    const user = await createUser();
    const lead = await createLead({
      name: 'Padaria',
      stage: 'CONTACTED',
      ids: { WHATSAPP: '+5511987654321' },
    });
    await prisma.lead.update({
      where: { id: lead.id },
      data: { nextFollowUpAt: tomorrow(), score: 60 },
    });

    await setDoNotContact(prisma, lead.id, true, user.id);
    const blocked = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(blocked).toMatchObject({
      doNotContact: true,
      stage: 'DO_NOT_CONTACT',
      nextFollowUpAt: null,
    });
    expect(blocked.score).toBeLessThan(60);
    await expect(
      changeStage(prisma, { leadId: lead.id, userId: user.id, toStage: 'NEW' }),
    ).rejects.toThrow(/bloqueio/);

    await setDoNotContact(prisma, lead.id, false, user.id);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({
      doNotContact: false,
      stage: 'NEW',
    });
    expect(await prisma.stageHistory.count({ where: { leadId: lead.id } })).toBe(2);
  });

  it('repetir a mesma operação não duplica histórico', async () => {
    const user = await createUser();
    const lead = await createLead({ name: 'Padaria' });
    await setDoNotContact(prisma, lead.id, true, user.id);
    await setDoNotContact(prisma, lead.id, true, user.id);
    expect(await prisma.stageHistory.count({ where: { leadId: lead.id } })).toBe(1);
  });
});

describe('excluir dados a pedido (LGPD)', () => {
  it('apaga o lead e tudo que depende dele, guardando só hashes', async () => {
    const user = await createUser();
    const lead = await createLead({
      name: 'Padaria da Maria',
      ids: {
        PHONE: '+5511987654321',
        WHATSAPP: '+5511987654321',
        EMAIL: 'maria@padaria.com',
        PLACE_ID: 'ChIJabc',
      },
    });
    await logInteraction(prisma, {
      leadId: lead.id,
      userId: user.id,
      channel: 'CALL',
      outcome: 'NO_ANSWER',
      nextFollowUpAt: tomorrow(),
    });
    await addTag(prisma, lead.id, 'Quente');

    await eraseLeadData(prisma, lead.id);

    expect(await prisma.lead.count()).toBe(0);
    expect(await prisma.interaction.count()).toBe(0);
    expect(await prisma.leadIdentifier.count()).toBe(0);
    expect(await prisma.leadTag.count()).toBe(0);
    const entries = await prisma.blocklistEntry.findMany();
    expect(entries.map((e) => e.type).sort()).toEqual(['EMAIL', 'PHONE']); // telefone e WhatsApp viram uma entrada só
    expect(entries.every((e) => /^[0-9a-f]{64}$/.test(e.valueHash))).toBe(true);
    expect(JSON.stringify(entries)).not.toContain('987654321');
  });

  it('limpa os dados brutos da planilha e impede reimportar o contato', async () => {
    const sheet = parseSpreadsheet(
      'a.csv',
      new Uint8Array(
        Buffer.from(
          'Nome,Telefone,Cidade\nPadaria da Maria,(11) 98765-4321,São Paulo\nOutra Loja,(11) 91111-2222,São Paulo\n',
        ),
      ),
    );
    const owner = await getOwner(prisma);
    const stage = async () => {
      const id = await createBatch(prisma, { fileName: 'a.csv', sheet, createdById: owner.id });
      await saveMapping(prisma, id, suggestMapping(sheet.headers));
      while (!(await processNextChunk(prisma, id)).done);
      return id;
    };
    const first = await stage();
    const row = await prisma.importRow.findFirstOrThrow({
      where: { batchId: first, rowNumber: 2 },
    });
    const lead = await createLead({ name: 'Padaria da Maria', ids: { PHONE: '+5511987654321' } });
    await prisma.importRow.update({ where: { id: row.id }, data: { matchedLeadId: lead.id } });

    await eraseLeadData(prisma, lead.id);

    const scrubbed = await prisma.importRow.findUniqueOrThrow({ where: { id: row.id } });
    expect(scrubbed.rawData).toEqual({});
    expect(scrubbed.normalized).toBeNull();
    // A outra linha do mesmo arquivo continua intacta.
    expect(
      (await prisma.importRow.findFirstOrThrow({ where: { batchId: first, rowNumber: 3 } }))
        .normalized,
    ).not.toBeNull();

    // Reimportar a mesma planilha: o contato apagado vem como inválido, a outra linha como existente/novo.
    const second = await stage();
    const rows = await prisma.importRow.findMany({
      where: { batchId: second },
      orderBy: { rowNumber: 'asc' },
    });
    expect(rows[0]).toMatchObject({ matchStatus: 'INVALID', decision: 'SKIP' });
    expect(rows[0].invalidReason).toMatch(/LGPD/);
    expect(rows[1].matchStatus).not.toBe('INVALID');
  });
});

describe('etiquetas e detalhe', () => {
  it('adiciona (sem duplicar) e remove etiquetas', async () => {
    const lead = await createLead({ name: 'Padaria' });
    await addTag(prisma, lead.id, ' Quente ');
    await addTag(prisma, lead.id, 'Quente');
    expect(await prisma.leadTag.count()).toBe(1);
    await expect(addTag(prisma, lead.id, '  ')).rejects.toThrow(/nome da etiqueta/);
    const tag = await prisma.tag.findFirstOrThrow();
    await removeTag(prisma, lead.id, tag.id);
    expect(await prisma.leadTag.count()).toBe(0);
  });

  it('carrega o detalhe com linha do tempo e modelos de WhatsApp', async () => {
    const user = await createUser();
    const lead = await createLead({ name: 'Padaria', ids: { PHONE: '+5511987654321' } });
    await prisma.messageTemplate.create({
      data: { name: 'Oi', channel: 'WHATSAPP', body: 'Oi {nome}' },
    });
    await prisma.messageTemplate.create({ data: { name: 'Email', channel: 'EMAIL', body: 'x' } });
    await logInteraction(prisma, {
      leadId: lead.id,
      userId: user.id,
      channel: 'CALL',
      outcome: 'NO_ANSWER',
      nextFollowUpAt: tomorrow(),
    });

    const detail = (await getLeadDetail(prisma, lead.id))!;
    expect(detail.templates.map((t) => t.name)).toEqual(['Oi']);
    expect(detail.timeline.map((t) => t.kind).sort()).toEqual(['interaction', 'stage']);
    expect(await getLeadDetail(prisma, 'nao-existe')).toBeNull();
    void readFileSync;
  });
});
