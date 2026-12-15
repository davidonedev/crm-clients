import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/db/client';
import { MappingForm } from '@/components/import/mapping-form';
import { PageHeader } from '@/components/page-header';
import { columnMapSchema, suggestMapping } from '@/server/import/mapping';

export const dynamic = 'force-dynamic';

export default async function MapeamentoPage({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = await params;
  const batch = await prisma.importBatch.findUnique({ where: { id: batchId } });
  if (!batch) notFound();
  if (batch.status !== 'MAPPING') redirect(`/importar/${batchId}/revisao`);

  const headers = z.array(z.string()).parse(batch.headers);
  const [sample, templates] = await Promise.all([
    prisma.importRow.findMany({
      where: { batchId },
      orderBy: { rowNumber: 'asc' },
      take: 3,
      select: { rawData: true },
    }),
    prisma.mappingTemplate.findMany({ orderBy: { createdAt: 'desc' } }),
  ]);
  const sampleRows = sample.map((row) => z.record(z.string(), z.string()).parse(row.rawData));

  return (
    <>
      <PageHeader
        title="Mapear colunas"
        description={`${batch.fileName} · ${batch.totalRows} linhas. Confira o que cada coluna significa; sugeri automaticamente pelo nome.`}
      />
      <MappingForm
        batchId={batchId}
        headers={headers}
        sampleRows={sampleRows}
        suggested={suggestMapping(headers)}
        templates={templates.flatMap((t) => {
          const parsed = columnMapSchema.safeParse(t.columnMap);
          return parsed.success ? [{ id: t.id, name: t.name, columnMap: parsed.data }] : [];
        })}
      />
    </>
  );
}
