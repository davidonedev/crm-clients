import { CHANNEL_LABEL, OUTCOME_LABEL, STAGE_LABEL } from '@/lib/labels';
import type { Channel, Outcome, Stage } from '@/generated/prisma/client';

export type TimelineKind = 'interaction' | 'stage' | 'import';

export interface TimelineItem {
  kind: TimelineKind;
  at: Date;
  title: string;
  detail: string | null;
}

interface Inputs {
  interactions: { createdAt: Date; channel: Channel; outcome: Outcome; notes: string | null }[];
  stageChanges: { createdAt: Date; fromStage: Stage | null; toStage: Stage }[];
  sources: { seenAt: Date; fileName: string }[];
}

/** Junta interações, mudanças de etapa e importações numa linha do tempo, da mais recente para a mais antiga. */
export function buildTimeline({ interactions, stageChanges, sources }: Inputs): TimelineItem[] {
  const items: TimelineItem[] = [
    ...interactions.map((i) => ({
      kind: 'interaction' as const,
      at: i.createdAt,
      title: `${CHANNEL_LABEL[i.channel]} · ${OUTCOME_LABEL[i.outcome]}`,
      detail: i.notes,
    })),
    ...stageChanges.map((s) => ({
      kind: 'stage' as const,
      at: s.createdAt,
      title: s.fromStage
        ? `Etapa: ${STAGE_LABEL[s.fromStage]} → ${STAGE_LABEL[s.toStage]}`
        : `Etapa: ${STAGE_LABEL[s.toStage]}`,
      detail: null,
    })),
    ...sources.map((s) => ({
      kind: 'import' as const,
      at: s.seenAt,
      title: 'Apareceu em uma importação',
      detail: s.fileName,
    })),
  ];
  return items.sort((a, b) => b.at.getTime() - a.at.getTime());
}
