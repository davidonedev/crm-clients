'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/db/client';
import { messageOf } from '@/server/import/errors';
import { deleteTemplate, saveTemplate } from '@/server/templates';

type Result = { ok: true } | { ok: false; error: string };

async function run(work: () => Promise<void>): Promise<Result> {
  try {
    await work();
    revalidatePath('/modelos');
    revalidatePath('/leads/[id]', 'page');
    return { ok: true };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}

export async function saveTemplateAction(id: string | null, input: unknown): Promise<Result> {
  return run(() => saveTemplate(prisma, id === null ? null : z.string().min(1).parse(id), input));
}

export async function deleteTemplateAction(id: string): Promise<Result> {
  return run(() => deleteTemplate(prisma, z.string().min(1).parse(id)));
}
