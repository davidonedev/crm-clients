import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/db/client';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/field';

export const dynamic = 'force-dynamic';

export default async function RevisaoPage({ params }: { params: Promise<{ batchId: string }> }) {
  const { batchId } = await params;
  const batch = await prisma.importBatch.findUnique({ where: { id: batchId } });
  if (!batch) notFound();
  if (batch.status === 'MAPPING') redirect(`/importar/${batchId}/mapeamento`);

  const lines: [string, number][] = [
    ['Novos', batch.newCount],
    ['Já na base', batch.existingCount],
    ['Possíveis duplicados', batch.possibleDupCount],
    ['Inválidos', batch.invalidCount],
    ['Repetidos na planilha', batch.inFileDupCount],
  ];
  return (
    <>
      <PageHeader title="Revisão" description={`${batch.fileName} · ${batch.totalRows} linhas`} />
      <Card className="grid max-w-md gap-2">
        {lines.map(([label, count]) => (
          <div key={label} className="flex justify-between text-sm">
            <span>{label}</span>
            <span className="tabular font-medium">{count}</span>
          </div>
        ))}
        <p className="text-muted-foreground pt-2 text-xs">
          A tela de revisão completa chega na próxima etapa.
        </p>
      </Card>
    </>
  );
}
