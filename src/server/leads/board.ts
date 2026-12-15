import type { PrismaClient, Stage } from '@/generated/prisma/client';
import { BOARD_STAGES } from '@/lib/kanban';

export const COLUMN_LIMIT = 100;

const select = {
  id: true,
  name: true,
  city: true,
  category: true,
  stage: true,
  score: true,
  doNotContact: true,
  nextFollowUpAt: true,
} as const;

export interface BoardLead {
  id: string;
  name: string;
  city: string | null;
  category: string | null;
  stage: Stage;
  score: number;
  doNotContact: boolean;
  /** ISO, para atravessar a fronteira servidor → cliente. */
  nextFollowUpAt: string | null;
}

export interface BoardColumn {
  stage: Stage;
  total: number;
  leads: BoardLead[];
}

/** Uma consulta por coluna (cards do maior para o menor score, até 100) mais a contagem total. */
export async function getBoard(db: PrismaClient): Promise<BoardColumn[]> {
  return Promise.all(
    BOARD_STAGES.map(async (stage) => {
      const [total, leads] = await Promise.all([
        db.lead.count({ where: { stage } }),
        db.lead.findMany({
          where: { stage },
          select,
          orderBy: [{ score: 'desc' }, { name: 'asc' }],
          take: COLUMN_LIMIT,
        }),
      ]);
      return {
        stage,
        total,
        leads: leads.map((lead) => ({
          ...lead,
          nextFollowUpAt: lead.nextFollowUpAt?.toISOString() ?? null,
        })),
      };
    }),
  );
}
