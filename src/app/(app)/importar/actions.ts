'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/db/client';
import { commitBatch, undoBatch, type CommitResult, type UndoResult } from '@/server/import/commit';
import { messageOf } from '@/server/import/errors';
import {
  setDecisionForRows,
  setDecisionForTab,
  tabSchema,
  type DecisionResult,
} from '@/server/import/review';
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

const decisionSchema = z.enum(['IMPORT', 'SKIP', 'MERGE', 'REACTIVATE', 'IMPORT_AS_NEW']);

export async function setDecisionAction(
  batchId: string,
  input: { rowIds: string[]; decision: string },
): Promise<ActionResult<DecisionResult>> {
  try {
    const rowIds = z.array(z.string().min(1)).min(1).max(5000).parse(input.rowIds);
    const result = await setDecisionForRows(
      prisma,
      batchIdSchema.parse(batchId),
      rowIds,
      decisionSchema.parse(input.decision),
    );
    revalidatePath(`/importar/${batchId}/revisao`);
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}

export async function setTabDecisionAction(
  batchId: string,
  input: { tab: string; decision: string },
): Promise<ActionResult<DecisionResult>> {
  try {
    const result = await setDecisionForTab(
      prisma,
      batchIdSchema.parse(batchId),
      tabSchema.parse(input.tab),
      decisionSchema.parse(input.decision),
    );
    revalidatePath(`/importar/${batchId}/revisao`);
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}

export async function confirmBatchAction(batchId: string): Promise<ActionResult<CommitResult>> {
  try {
    const result = await commitBatch(prisma, batchIdSchema.parse(batchId));
    revalidatePath('/', 'layout');
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}

export async function undoBatchAction(batchId: string): Promise<ActionResult<UndoResult>> {
  try {
    const result = await undoBatch(prisma, batchIdSchema.parse(batchId));
    revalidatePath('/', 'layout');
    return { ok: true, ...result };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}
