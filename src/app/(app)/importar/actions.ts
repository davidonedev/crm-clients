'use server';

import { z } from 'zod';
import { prisma } from '@/db/client';
import { messageOf } from '@/server/import/errors';
import { processNextChunk, saveMapping } from '@/server/import/stage';

const batchIdSchema = z.string().min(1);
const mappingInputSchema = z.object({
  map: z.record(z.string(), z.string().optional()),
  saveTemplateAs: z.string().max(80).optional(),
});

type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export async function saveMappingAction(batchId: string, input: unknown): Promise<ActionResult> {
  try {
    const id = batchIdSchema.parse(batchId);
    const { map, saveTemplateAs } = mappingInputSchema.parse(input);
    // Campos deixados em branco no formulário não entram no mapeamento.
    const cleaned = Object.fromEntries(Object.entries(map).filter(([, column]) => column));
    await saveMapping(prisma, id, cleaned, { saveTemplateAs });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}

export async function processChunkAction(
  batchId: string,
): Promise<ActionResult<{ processed: number; total: number; done: boolean }>> {
  try {
    const progress = await processNextChunk(prisma, batchIdSchema.parse(batchId));
    return { ok: true, ...progress };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}
