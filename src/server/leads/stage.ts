import type { PrismaClient, Stage } from '@/generated/prisma/client';
import { isOpenStage, validateStageChange } from '@/lib/stage-rules';
import { UserError } from '@/server/import/errors';
import { refreshScore } from './score';

export interface ChangeStageInput {
  leadId: string;
  toStage: Stage;
  userId: string;
  lostReason?: string | null;
  nextFollowUpAt?: Date | null;
}

/** Muda a etapa aplicando as regras do funil e registra o histórico. Usado pela ficha e pelo Kanban. */
export async function changeStage(db: PrismaClient, input: ChangeStageInput): Promise<void> {
  const lead = await db.lead.findUnique({ where: { id: input.leadId } });
  if (!lead) throw new UserError('Lead não encontrado.');
  if (input.toStage === 'DO_NOT_CONTACT')
    return setDoNotContact(db, input.leadId, true, input.userId);

  const problem = validateStageChange({
    from: lead.stage,
    to: input.toStage,
    lostReason: input.lostReason,
    nextFollowUpAt: input.nextFollowUpAt,
  });
  if (problem) throw new UserError(problem);

  await db.$transaction(async (tx) => {
    await tx.lead.update({
      where: { id: lead.id },
      data: {
        stage: input.toStage,
        lostReason: input.toStage === 'LOST' ? input.lostReason!.trim() : null,
        // Fora do funil aberto o lead sai da fila de follow-up.
        nextFollowUpAt: isOpenStage(input.toStage)
          ? (input.nextFollowUpAt ?? lead.nextFollowUpAt)
          : null,
      },
    });
    await tx.stageHistory.create({
      data: {
        leadId: lead.id,
        fromStage: lead.stage,
        toStage: input.toStage,
        userId: input.userId,
      },
    });
  });
}

/**
 * "Não contatar": bloqueia mensagens, tira o lead das filas e impede reimportação/reativação.
 * Com `block = false` remove o bloqueio e devolve o lead para NEW.
 */
export async function setDoNotContact(
  db: PrismaClient,
  leadId: string,
  block: boolean,
  userId: string,
): Promise<void> {
  const lead = await db.lead.findUnique({ where: { id: leadId } });
  if (!lead) throw new UserError('Lead não encontrado.');
  if (block === lead.doNotContact) return;

  await db.$transaction(async (tx) => {
    const to: Stage = block ? 'DO_NOT_CONTACT' : 'NEW';
    await tx.lead.update({
      where: { id: leadId },
      data: { doNotContact: block, stage: to, nextFollowUpAt: null, lostReason: null },
    });
    await tx.stageHistory.create({ data: { leadId, fromStage: lead.stage, toStage: to, userId } });
    await refreshScore(tx, leadId);
  });
}
