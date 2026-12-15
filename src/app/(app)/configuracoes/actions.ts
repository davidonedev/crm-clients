'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/db/client';
import { messageOf } from '@/server/import/errors';
import { recalculateAllScores } from '@/server/leads/score';
import { saveAppSettings } from '@/server/settings';
import { z } from 'zod';

type Result = { ok: true; recalculated: number | null } | { ok: false; error: string };

export async function saveSettingsAction(input: unknown): Promise<Result> {
  try {
    const { targetsChanged } = await saveAppSettings(prisma, input);
    const recalculated = targetsChanged ? await recalculateAllScores(prisma) : null;
    for (const path of ['/configuracoes', '/leads', '/hoje', '/kanban']) revalidatePath(path);
    return { ok: true, recalculated };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0].message };
    return { ok: false, error: messageOf(error) };
  }
}
