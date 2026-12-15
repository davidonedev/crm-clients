import Link from 'next/link';
import { prisma } from '@/db/client';
import { UploadForm } from '@/components/import/upload-form';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Table, Td, Th, Tr } from '@/components/ui/table';
import { formatDate } from '@/lib/format';
import { batchHref, BATCH_STATUS_LABEL, BATCH_STATUS_TONE } from '@/lib/labels';

export const dynamic = 'force-dynamic';

export default async function ImportarPage() {
  const batches = await prisma.importBatch.findMany({ orderBy: { createdAt: 'desc' }, take: 20 });

  return (
    <>
      <PageHeader
        title="Importar"
        description="Envie uma planilha. Nada é gravado antes de você revisar o que já existe na base."
      />
      <UploadForm />

      <h2 className="text-muted-foreground mt-8 mb-3 text-sm font-medium">Importações recentes</h2>
      {batches.length === 0 ? (
        <p className="border-border bg-surface text-muted-foreground rounded-xl border border-dashed px-6 py-10 text-center text-sm">
          Nenhuma importação ainda.
        </p>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Arquivo</Th>
              <Th>Data</Th>
              <Th>Situação</Th>
              <Th className="text-right">Linhas</Th>
              <Th className="text-right">Novos</Th>
            </tr>
          </thead>
          <tbody>
            {batches.map((batch) => (
              <Tr key={batch.id}>
                <Td>
                  <Link
                    href={batchHref(batch)}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    {batch.fileName}
                  </Link>
                  {batch.source && (
                    <div className="text-muted-foreground text-xs">{batch.source}</div>
                  )}
                </Td>
                <Td className="tabular text-muted-foreground">{formatDate(batch.createdAt)}</Td>
                <Td>
                  <Badge tone={BATCH_STATUS_TONE[batch.status]}>
                    {BATCH_STATUS_LABEL[batch.status]}
                  </Badge>
                </Td>
                <Td className="tabular text-right">{batch.totalRows}</Td>
                <Td className="tabular text-right">{batch.newCount}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
