import type { Stage } from '@/generated/prisma/client';
import { Badge } from '@/components/ui/badge';
import { STAGE_LABEL, STAGE_TONE } from '@/lib/labels';

export function StageBadge({ stage }: { stage: Stage }) {
  return <Badge tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Badge>;
}
