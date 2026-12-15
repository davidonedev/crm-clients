import type { Prisma } from '@/generated/prisma/client';
import { phoneKind } from '@/lib/normalize';
import { calculateScore } from '@/lib/score';

type Db = Prisma.TransactionClient;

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
  const score = calculateScore({
    hasWebsite: lead.hasWebsite,
    hasWhatsappOrMobile: lead.identifiers.some(
      (id) => id.type === 'WHATSAPP' || phoneKind(id.valueNormalized) === 'mobile',
    ),
    rating: lead.rating,
    reviewsCount: lead.reviewsCount,
    isTargetCategory: false,
    hasInstagram: lead.instagram !== null,
    doNotContact: lead.doNotContact,
  });
  await db.lead.update({ where: { id: leadId }, data: { score } });
  return score;
}
