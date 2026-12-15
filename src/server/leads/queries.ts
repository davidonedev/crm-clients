import { prisma } from '@/db/client';
import { normalizeName } from '@/lib/normalize';

const CLOSED_STAGES = ['WON', 'LOST', 'DO_NOT_CONTACT'] as const;

const listSelect = {
  id: true,
  name: true,
  category: true,
  city: true,
  state: true,
  stage: true,
  score: true,
  doNotContact: true,
  lastContactedAt: true,
  nextFollowUpAt: true,
  identifiers: { where: { type: 'WHATSAPP' as const }, select: { valueNormalized: true }, take: 1 },
};

export async function listLeads(search?: string) {
  const tokens = search ? normalizeName(search).split(' ').filter(Boolean) : [];
  const where = { AND: tokens.map((token) => ({ nameNormalized: { contains: token } })) };
  const [leads, total] = await Promise.all([
    prisma.lead.findMany({
      where,
      select: listSelect,
      orderBy: [{ score: 'desc' }, { name: 'asc' }],
      take: 100,
    }),
    prisma.lead.count({ where }),
  ]);
  return { leads, total };
}

/** Follow-ups vencidos e do dia, dos mais promissores para os menos. */
export async function listDueToday() {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return prisma.lead.findMany({
    where: {
      doNotContact: false,
      stage: { notIn: [...CLOSED_STAGES] },
      nextFollowUpAt: { lte: endOfToday },
    },
    select: listSelect,
    orderBy: [{ score: 'desc' }, { nextFollowUpAt: 'asc' }],
  });
}
