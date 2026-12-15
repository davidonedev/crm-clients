import type { Lead, Prisma, PrismaClient } from '@/generated/prisma/client';
import { phoneKind } from '@/lib/normalize';
import { calculateScore } from '@/lib/score';
import { isTargetCategory } from '@/lib/score/target';
import { getTargetKeys } from '@/server/settings';

type Db = Prisma.TransactionClient;

type PhoneIdentifier = { type: string; valueNormalized: string };

/** Score do lead a partir do estado atual e das categorias-alvo configuradas. */
export function scoreOfLead(
  lead: Lead,
  identifiers: PhoneIdentifier[],
  targets: Set<string>,
): number {
  return calculateScore({
    hasWebsite: lead.hasWebsite,
    hasWhatsappOrMobile: identifiers.some(
      (id) => id.type === 'WHATSAPP' || phoneKind(id.valueNormalized) === 'mobile',
    ),
    rating: lead.rating,
    reviewsCount: lead.reviewsCount,
    isTargetCategory: isTargetCategory(lead.category, targets),
    hasInstagram: lead.instagram !== null,
    doNotContact: lead.doNotContact,
  });
}

/** Recalcula e grava o score do lead a partir do estado atual. */
export async function refreshScore(db: Db, leadId: string): Promise<number> {
  const lead = await db.lead.findUniqueOrThrow({
    where: { id: leadId },
    include: {
      identifiers: {
        where: { type: { in: ['PHONE', 'WHATSAPP'] } },
        select: { type: true, valueNormalized: true },
      },
    },
  });
  const score = scoreOfLead(lead, lead.identifiers, await getTargetKeys(db));
  await db.lead.update({ where: { id: leadId }, data: { score } });
  return score;
}

const RECALC_CHUNK = 500;

/** Refaz o score de todos os leads (ex.: depois de mudar as categorias-alvo). Devolve quantos mudaram. */
export async function recalculateAllScores(db: PrismaClient): Promise<number> {
  const targets = await getTargetKeys(db);
  let changed = 0;
  let cursor: string | undefined;
  for (;;) {
    const leads = await db.lead.findMany({
      take: RECALC_CHUNK,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy: { id: 'asc' },
      include: {
        identifiers: {
          where: { type: { in: ['PHONE', 'WHATSAPP'] } },
          select: { type: true, valueNormalized: true },
        },
      },
    });
    if (leads.length === 0) break;
    const updates = leads.flatMap((lead) => {
      const score = scoreOfLead(lead, lead.identifiers, targets);
      return score === lead.score
        ? []
        : [db.lead.update({ where: { id: lead.id }, data: { score } })];
    });
    if (updates.length > 0) await db.$transaction(updates);
    changed += updates.length;
    cursor = leads[leads.length - 1].id;
  }
  return changed;
}
