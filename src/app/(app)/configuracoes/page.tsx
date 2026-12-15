import { PageHeader } from '@/components/page-header';
import { SettingsForm } from '@/components/settings/settings-form';
import { StageBadge } from '@/components/stage-badge';
import { prisma } from '@/db/client';
import { BOARD_STAGES } from '@/lib/kanban';
import { getAppSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

export default async function ConfiguracoesPage() {
  const settings = await getAppSettings(prisma);
  return (
    <>
      <PageHeader
        title="Configurações"
        description="Ajustes da deduplicação, do score e dos motivos de perda."
      />
      <SettingsForm
        initial={{
          similarityThreshold: settings.similarityThreshold,
          targetCategories: settings.targetCategories.join('\n'),
          lostReasons: settings.lostReasons.join('\n'),
          prospectStatuses: settings.prospectStatuses.join('\n'),
        }}
      />
      <section aria-labelledby="etapas" className="mt-10 max-w-xl">
        <h2 id="etapas" className="text-sm font-semibold">
          Etapas do funil
        </h2>
        <p className="text-muted-foreground mt-1 mb-3 text-xs">
          Fixas: as regras do funil (motivo de perda, follow-up, Não contatar) dependem delas.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {BOARD_STAGES.map((stage) => (
            <StageBadge key={stage} stage={stage} />
          ))}
        </div>
      </section>
    </>
  );
}
