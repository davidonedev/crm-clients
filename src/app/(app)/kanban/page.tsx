import { prisma } from '@/db/client';
import { Board } from '@/components/kanban/board';
import { PageHeader } from '@/components/page-header';
import { COLUMN_LIMIT, getBoard } from '@/server/leads/board';
import { getAppSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

export default async function KanbanPage() {
  const [columns, { lostReasons }] = await Promise.all([getBoard(prisma), getAppSettings(prisma)]);
  const total = columns.reduce((sum, column) => sum + column.total, 0);
  const truncated = columns.some((column) => column.total > COLUMN_LIMIT);

  return (
    <>
      <PageHeader
        title="Kanban"
        description={`${total} leads no funil. Arraste para mudar de etapa; perdido pede o motivo e sair de Novo pede a data do próximo follow-up.${truncated ? ` Cada coluna mostra os ${COLUMN_LIMIT} de maior score.` : ''}`}
      />
      <Board columns={columns} lostReasons={lostReasons} />
    </>
  );
}
