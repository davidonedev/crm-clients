import { prisma } from '@/db/client';
import { hashPassword } from '@/lib/password';
import { normalizeName } from '@/lib/normalize';
import { calculateScore } from '@/lib/score';
import { buildSeedLeads } from '@/db/seed-data';
import type { Channel, Outcome, Stage } from '@/generated/prisma/client';

const DAY = 24 * 60 * 60 * 1000;

const OUTCOME_BY_STAGE: Partial<Record<Stage, Outcome>> = {
  CONTACTED: 'NO_ANSWER',
  REPLIED: 'REPLIED',
  INTERESTED: 'INTERESTED',
  PROPOSAL_SENT: 'INTERESTED',
  LOST: 'DECLINED',
  WON: 'INTERESTED',
};

async function resetDatabase(): Promise<void> {
  // Ordem respeita as chaves estrangeiras. Só roda fora de produção.
  await prisma.$transaction([
    prisma.leadTag.deleteMany(),
    prisma.leadSource.deleteMany(),
    prisma.importRow.deleteMany(),
    prisma.importBatch.deleteMany(),
    prisma.interaction.deleteMany(),
    prisma.stageHistory.deleteMany(),
    prisma.leadIdentifier.deleteMany(),
    prisma.lead.deleteMany(),
    prisma.tag.deleteMany(),
    prisma.messageTemplate.deleteMany(),
    prisma.mappingTemplate.deleteMany(),
    prisma.appSetting.deleteMany(),
    prisma.blocklistEntry.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('O seed apaga dados e não pode rodar em produção.');
  }
  await resetDatabase();

  const user = await prisma.user.create({
    data: {
      name: 'Administrador',
      email: 'admin@crm.local',
      passwordHash: await hashPassword('admin123'),
      role: 'ADMIN',
    },
  });

  const batch = await prisma.importBatch.create({
    data: {
      fileName: 'seed.csv',
      source: 'Seed',
      status: 'COMMITTED',
      createdById: user.id,
      newCount: 50,
      totalRows: 50,
    },
  });

  const tags = await Promise.all(
    ['Quente', 'Indicação', 'Retornar'].map((name) => prisma.tag.create({ data: { name } })),
  );

  const now = Date.now();
  for (const seed of buildSeedLeads()) {
    const contacted = seed.stage !== 'NEW';
    const contactedAt = new Date(now - ((seed.index % 20) + 1) * DAY);
    const lead = await prisma.lead.create({
      data: {
        name: seed.name,
        nameNormalized: normalizeName(seed.name),
        category: seed.category,
        city: seed.city,
        state: seed.state,
        mapsUrl: seed.mapsUrl,
        rating: seed.rating,
        reviewsCount: seed.reviewsCount,
        hasWebsite: seed.hasWebsite,
        instagram: seed.instagram,
        stage: seed.stage,
        doNotContact: seed.doNotContact,
        score: calculateScore({
          hasWebsite: seed.hasWebsite,
          hasWhatsappOrMobile: true,
          rating: seed.rating,
          reviewsCount: seed.reviewsCount,
          isTargetCategory: seed.index % 2 === 0,
          hasInstagram: seed.instagram !== null,
          doNotContact: seed.doNotContact,
        }),
        ownerId: user.id,
        firstContactedAt: contacted ? contactedAt : null,
        lastContactedAt: contacted ? contactedAt : null,
        nextFollowUpAt:
          contacted && !['WON', 'LOST', 'DO_NOT_CONTACT'].includes(seed.stage)
            ? new Date(now + ((seed.index % 7) - 3) * DAY)
            : null,
        lostReason: seed.stage === 'LOST' ? 'Sem interesse' : null,
        identifiers: {
          create: [
            { type: 'PHONE', valueNormalized: seed.phone, rawValue: seed.phone },
            { type: 'WHATSAPP', valueNormalized: seed.phone, rawValue: seed.phone },
            { type: 'PLACE_ID', valueNormalized: seed.placeId, rawValue: seed.mapsUrl },
            ...(seed.instagram
              ? [
                  {
                    type: 'INSTAGRAM' as const,
                    valueNormalized: seed.instagram,
                    rawValue: `@${seed.instagram}`,
                  },
                ]
              : []),
          ],
        },
        sources: { create: { batchId: batch.id } },
      },
    });

    const outcome = OUTCOME_BY_STAGE[seed.stage];
    if (contacted && outcome) {
      const attempts = (seed.index % 3) + 1;
      await prisma.interaction.createMany({
        data: Array.from({ length: attempts }, (_, n) => ({
          leadId: lead.id,
          userId: user.id,
          channel: (n % 2 === 0 ? 'WHATSAPP' : 'CALL') satisfies Channel,
          outcome: n === attempts - 1 ? outcome : 'NO_ANSWER',
          createdAt: new Date(contactedAt.getTime() - (attempts - 1 - n) * DAY),
        })),
      });
      await prisma.stageHistory.create({
        data: { leadId: lead.id, fromStage: 'NEW', toStage: seed.stage, userId: user.id },
      });
    }
    if (seed.index % 8 === 0) {
      await prisma.leadTag.create({
        data: { leadId: lead.id, tagId: tags[seed.index % tags.length].id },
      });
    }
  }

  await prisma.messageTemplate.create({
    data: {
      name: 'Primeiro contato',
      channel: 'WHATSAPP',
      body: 'Olá, {nome}! Vi que a {categoria} em {cidade} ainda não tem site. Posso te mostrar como ficaria?',
    },
  });
  await prisma.appSetting.create({ data: { key: 'similarityThreshold', value: 0.6 } });

  console.log('Seed concluído: 1 usuário, 50 leads, 1 modelo de mensagem.');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
