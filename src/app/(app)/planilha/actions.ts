'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/db/client';
import { messageOf } from '@/server/import/errors';
import { updateProspect } from '@/server/leads/prospect';

type Result = { ok: true } | { ok: false; error: string };

const schema = z.object({
  status: z.string().max(80).nullable().optional(),
  comment: z.string().nullable().optional(),
});

export async function updateProspectAction(leadId: string, input: unknown): Promise<Result> {
  try {
    await updateProspect(prisma, z.string().min(1).parse(leadId), schema.parse(input));
    revalidatePath(`/leads/${leadId}`);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof z.ZodError ? 'Dados inválidos.' : messageOf(error),
    };
  }
}
