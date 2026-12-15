import { PageHeader } from '@/components/page-header';
import { TemplateManager } from '@/components/settings/template-manager';
import { prisma } from '@/db/client';
import { listTemplates } from '@/server/templates';

export const dynamic = 'force-dynamic';

export default async function ModelosPage() {
  const templates = await listTemplates(prisma);
  return (
    <>
      <PageHeader
        title="Modelos de mensagem"
        description="Textos prontos para o WhatsApp. {nome}, {cidade} e {categoria} são preenchidos com os dados do lead."
      />
      <TemplateManager
        templates={templates.map(({ id, name, channel, body }) => ({ id, name, channel, body }))}
      />
    </>
  );
}
