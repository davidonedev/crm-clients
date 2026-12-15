import type { Channel, Outcome, PrismaClient, Stage } from '@/generated/prisma/client';
import { UserError } from '@/server/import/errors';

/** A tentativa faz o lead avançar no funil (nunca recuar). */
export function nextStageAfterInteraction(stage: Stage, outcome: Outcome): Stage {
  if (stage === 'NEW') {
    if (outcome === 'INTERESTED') return 'INTERESTED';
    return outcome === 'REPLIED' ? 'REPLIED' : 'CONTACTED';
  }
  if (stage === 'CONTACTED') {
    if (outcome === 'INTERESTED') return 'INTERESTED';
    if (outcome === 'REPLIED') return 'REPLIED';
  }
  if (stage === 'REPLIED' && outcome === 'INTERESTED') return 'INTERESTED';
  return stage;
}

export interface LogInteractionInput {
  leadId: string;
  userId: string;
  channel: Channel;
  outcome: Outcome;
  notes?: string | null;
  nextFollowUpAt?: Date | null;
}

/** Registra uma tentativa de contato (somente inserção) e atualiza datas, etapa e follow-up do lead. */
export async function logInteraction(db: PrismaClient, input: LogInteractionInput): Promise<void> {
  const lead = await db.lead.findUnique({ where: { id: input.leadId } });
  if (!lead) throw new UserError('Lead não encontrado.');
  if (lead.doNotContact) throw new UserError('Este lead está como "Não contatar".');

  const nextStage = nextStageAfterInteraction(lead.stage, input.outcome);
  if (lead.stage === 'NEW' && !input.nextFollowUpAt)
    throw new UserError('Informe a data do próximo follow-up.');

  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.interaction.create({
      data: {
        leadId: lead.id,
        userId: input.userId,
        channel: input.channel,
        outcome: input.outcome,
        notes: input.notes?.trim() || null,
      },
    });
    await tx.lead.update({
      where: { id: lead.id },
      data: {
        stage: nextStage,
        firstContactedAt: lead.firstContactedAt ?? now,
        lastContactedAt: now,
        ...(input.nextFollowUpAt ? { nextFollowUpAt: input.nextFollowUpAt } : {}),
      },
    });
    if (nextStage !== lead.stage) {
      await tx.stageHistory.create({
        data: { leadId: lead.id, fromStage: lead.stage, toStage: nextStage, userId: input.userId },
      });
    }
  });
}
