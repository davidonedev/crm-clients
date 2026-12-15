import type { PrismaClient, Stage } from '@/generated/prisma/client';
import { isAlreadyProspected } from './prospected';

export interface LeadMatchSummary {
  id: string;
  name: string;
  city: string | null;
  category: string | null;
  stage: Stage;
  lostReason: string | null;
  doNotContact: boolean;
  lastContactedAt: Date | null;
  interactionsCount: number;
  alreadyProspected: boolean;
  /** Telefone principal (E.164), para comparar lado a lado. */
  phone: string | null;
}

/** Dados para o selo "Já prospectado em ... · etapa · N tentativas", em uma consulta só. */
export async function loadLeadSummaries(
  db: PrismaClient,
  leadIds: string[],
): Promise<Map<string, LeadMatchSummary>> {
  if (leadIds.length === 0) return new Map();
  const leads = await db.lead.findMany({
    where: { id: { in: [...new Set(leadIds)] } },
    select: {
      id: true,
      name: true,
      city: true,
      category: true,
      stage: true,
      lostReason: true,
      doNotContact: true,
      lastContactedAt: true,
      _count: { select: { interactions: true } },
      identifiers: {
        where: { type: { in: ['PHONE', 'WHATSAPP'] } },
        select: { valueNormalized: true },
        take: 1,
      },
    },
  });
  return new Map(
    leads.map(({ _count, identifiers, ...lead }) => [
      lead.id,
      {
        ...lead,
        interactionsCount: _count.interactions,
        phone: identifiers[0]?.valueNormalized ?? null,
        alreadyProspected: isAlreadyProspected({
          stage: lead.stage,
          interactionsCount: _count.interactions,
        }),
      },
    ]),
  );
}
