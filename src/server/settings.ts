import { z } from 'zod';
import type { PrismaClient } from '@/generated/prisma/client';
import { DEFAULT_SIMILARITY_THRESHOLD } from '@/server/dedup/types';
import { SIMILARITY_SETTING_KEY } from '@/server/dedup/threshold';
import { targetKeys } from '@/lib/score/target';

export const TARGET_CATEGORIES_KEY = 'targetCategories';
export const LOST_REASONS_KEY = 'lostReasons';
export const PROSPECT_STATUSES_KEY = 'prospectStatuses';

export const DEFAULT_PROSPECT_STATUSES = [
  'Não consegui contato',
  'Aguardando resposta',
  'Reunião marcada',
  'Não quis o site',
  'Website fechado',
];

export const DEFAULT_LOST_REASONS = [
  'Sem interesse',
  'Já tem site',
  'Preço',
  'Sem resposta',
  'Fechou com outro',
];

const list = z.array(z.string()).catch([]);

export interface AppSettings {
  similarityThreshold: number;
  targetCategories: string[];
  lostReasons: string[];
  prospectStatuses: string[];
}

export async function getAppSettings(db: PrismaClient): Promise<AppSettings> {
  const rows = await db.appSetting.findMany({
    where: {
      key: {
        in: [
          SIMILARITY_SETTING_KEY,
          TARGET_CATEGORIES_KEY,
          LOST_REASONS_KEY,
          PROSPECT_STATUSES_KEY,
        ],
      },
    },
  });
  const value = (key: string) => rows.find((row) => row.key === key)?.value;
  const threshold = z.number().gt(0).lte(1).safeParse(value(SIMILARITY_SETTING_KEY));
  const reasons = list.parse(value(LOST_REASONS_KEY));
  return {
    similarityThreshold: threshold.success ? threshold.data : DEFAULT_SIMILARITY_THRESHOLD,
    targetCategories: list.parse(value(TARGET_CATEGORIES_KEY)),
    lostReasons: value(LOST_REASONS_KEY) === undefined ? DEFAULT_LOST_REASONS : reasons,
    prospectStatuses:
      value(PROSPECT_STATUSES_KEY) === undefined
        ? DEFAULT_PROSPECT_STATUSES
        : list.parse(value(PROSPECT_STATUSES_KEY)),
  };
}

export async function getTargetKeys(db: {
  appSetting: PrismaClient['appSetting'];
}): Promise<Set<string>> {
  const row = await db.appSetting.findUnique({ where: { key: TARGET_CATEGORIES_KEY } });
  return targetKeys(list.parse(row?.value));
}

/** Uma entrada por linha; remove vazias e repetidas (ignorando caixa/acento) mantendo a ordem. */
export function parseLines(text: string, max = 50): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const value = line.trim().replace(/\s+/g, ' ').slice(0, 80);
    const key = [...targetKeys([value])][0];
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out.slice(0, max);
}

export const settingsInputSchema = z.object({
  similarityThreshold: z.coerce
    .number()
    .min(0.3, 'Use um valor entre 0,30 e 0,95.')
    .max(0.95, 'Use um valor entre 0,30 e 0,95.'),
  targetCategories: z.string().transform((text) => parseLines(text)),
  lostReasons: z.string().transform((text) => parseLines(text, 20)),
  prospectStatuses: z.string().transform((text) => parseLines(text, 30)),
});

export type SettingsInput = z.input<typeof settingsInputSchema>;

/** Salva as configurações. Devolve true se as categorias-alvo mudaram (os scores precisam ser refeitos). */
export async function saveAppSettings(
  db: PrismaClient,
  input: unknown,
): Promise<{ targetsChanged: boolean }> {
  const data = settingsInputSchema.parse(input);
  const before = await getAppSettings(db);
  const entries: [string, unknown][] = [
    [SIMILARITY_SETTING_KEY, data.similarityThreshold],
    [TARGET_CATEGORIES_KEY, data.targetCategories],
    [LOST_REASONS_KEY, data.lostReasons],
    [PROSPECT_STATUSES_KEY, data.prospectStatuses],
  ];
  await db.$transaction(
    entries.map(([key, value]) =>
      db.appSetting.upsert({
        where: { key },
        create: { key, value: value as never },
        update: { value: value as never },
      }),
    ),
  );
  const sameTargets =
    [...targetKeys(before.targetCategories)].sort().join('|') ===
    [...targetKeys(data.targetCategories)].sort().join('|');
  return { targetsChanged: !sameTargets };
}
