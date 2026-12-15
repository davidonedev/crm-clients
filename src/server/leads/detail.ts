import type { PrismaClient } from '@/generated/prisma/client';
import { buildTimeline } from '@/lib/timeline';

export async function getLeadDetail(db: PrismaClient, leadId: string) {
  const lead = await db.lead.findUnique({
    where: { id: leadId },
    include: {
      identifiers: { orderBy: { type: 'asc' } },
      tags: { include: { tag: true } },
      interactions: { orderBy: { createdAt: 'desc' } },
      stageHistory: { orderBy: { createdAt: 'desc' } },
      sources: { include: { batch: { select: { fileName: true } } } },
    },
  });
  if (!lead) return null;

  const [templates, allTags] = await Promise.all([
    db.messageTemplate.findMany({ where: { channel: 'WHATSAPP' }, orderBy: { name: 'asc' } }),
    db.tag.findMany({ orderBy: { name: 'asc' } }),
  ]);

  return {
    lead,
    templates,
    allTags,
    timeline: buildTimeline({
      interactions: lead.interactions,
      stageChanges: lead.stageHistory,
      sources: lead.sources.map((source) => ({
        seenAt: source.seenAt,
        fileName: source.batch.fileName,
      })),
    }),
  };
}
