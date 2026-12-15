import { z } from 'zod';
import type { PrismaClient } from '@/generated/prisma/client';
import { DEFAULT_SIMILARITY_THRESHOLD } from './types';

export const SIMILARITY_SETTING_KEY = 'similarityThreshold';

const thresholdSchema = z.number().gt(0).lte(1);

/** Limiar configurável em Configurações; valor ausente ou inválido volta ao padrão (0,6). */
export async function getSimilarityThreshold(db: PrismaClient): Promise<number> {
  const setting = await db.appSetting.findUnique({ where: { key: SIMILARITY_SETTING_KEY } });
  const parsed = thresholdSchema.safeParse(setting?.value);
  return parsed.success ? parsed.data : DEFAULT_SIMILARITY_THRESHOLD;
}
