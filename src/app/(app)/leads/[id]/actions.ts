'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/db/client';
import { messageOf, UserError } from '@/server/import/errors';
import { eraseLeadData } from '@/server/leads/erase';
import { logInteraction } from '@/server/leads/interactions';
import { changeStage, setDoNotContact } from '@/server/leads/stage';
import { addTag, removeTag } from '@/server/leads/tags';
import { getOwner } from '@/server/owner';

type Result = { ok: true } | { ok: false; error: string };

const id = z.string().min(1);
/** "2026-03-12" (campo de data) → 12/03/2026 às 09:00 no horário local; vazio → null. */
const dateField = z
  .string()
  .optional()
  .transform((value) => (value ? new Date(`${value}T09:00:00`) : null))
  .refine((date) => date === null || !Number.isNaN(date.getTime()), 'Data inválida.');

async function run(leadId: string, work: (userId: string) => Promise<void>): Promise<Result> {
  try {
    const owner = await getOwner(prisma);
    await work(owner.id);
    revalidatePath(`/leads/${leadId}`);
    revalidatePath('/leads');
    revalidatePath('/hoje');
    revalidatePath('/kanban');
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof z.ZodError ? 'Confira os campos do formulário.' : messageOf(error),
    };
  }
}

const interactionSchema = z.object({
  channel: z.enum(['WHATSAPP', 'CALL', 'EMAIL', 'VISIT', 'INSTAGRAM']),
  outcome: z.enum(['NO_ANSWER', 'REPLIED', 'INTERESTED', 'DECLINED', 'INVALID_NUMBER']),
  notes: z.string().max(2000).optional(),
  nextFollowUpAt: dateField,
});

export async function logInteractionAction(leadId: string, input: unknown): Promise<Result> {
  return run(leadId, async (userId) => {
    const data = interactionSchema.parse(input);
    await logInteraction(prisma, { leadId: id.parse(leadId), userId, ...data });
  });
}

const stageSchema = z.object({
  toStage: z.enum([
    'NEW',
    'CONTACTED',
    'REPLIED',
    'INTERESTED',
    'PROPOSAL_SENT',
    'WON',
    'LOST',
    'DO_NOT_CONTACT',
  ]),
  lostReason: z.string().max(200).optional(),
  nextFollowUpAt: dateField,
});

export async function changeStageAction(leadId: string, input: unknown): Promise<Result> {
  return run(leadId, async (userId) => {
    const data = stageSchema.parse(input);
    await changeStage(prisma, { leadId: id.parse(leadId), userId, ...data });
  });
}

export async function setDoNotContactAction(leadId: string, block: boolean): Promise<Result> {
  return run(leadId, (userId) =>
    setDoNotContact(prisma, id.parse(leadId), z.boolean().parse(block), userId),
  );
}

export async function addTagAction(leadId: string, name: string): Promise<Result> {
  return run(leadId, () => addTag(prisma, id.parse(leadId), z.string().parse(name)));
}

export async function removeTagAction(leadId: string, tagId: string): Promise<Result> {
  return run(leadId, () => removeTag(prisma, id.parse(leadId), id.parse(tagId)));
}

/** Exige digitar EXCLUIR para evitar clique acidental: a exclusão não tem volta. */
export async function eraseLeadAction(leadId: string, confirmation: string): Promise<Result> {
  return run(leadId, async () => {
    if (confirmation.trim().toUpperCase() !== 'EXCLUIR')
      throw new UserError('Digite EXCLUIR para confirmar.');
    await eraseLeadData(prisma, id.parse(leadId));
  });
}
