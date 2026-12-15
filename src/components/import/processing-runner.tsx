'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { processChunkAction } from '@/app/(app)/importar/actions';
import { Button } from '@/components/ui/button';
import { Card, ProgressBar } from '@/components/ui/field';

/** Processa o lote em blocos de 500 linhas, mostrando o progresso, e abre a revisão no fim. */
export function ProcessingRunner({ batchId }: { batchId: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [progress, setProgress] = useState({ processed: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (started.current && attempt === 0) return;
    started.current = true;

    async function run() {
      setError(null);
      for (;;) {
        const result = await processChunkAction(batchId);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setProgress({ processed: result.processed, total: result.total });
        if (result.done) {
          router.push(`/importar/${batchId}/revisao`);
          return;
        }
      }
    }
    // Sem cleanup: no modo dev o React monta o efeito duas vezes, e cancelar a primeira execução travava a tela.
    void run();
  }, [batchId, attempt, router]);

  const ratio = progress.total ? progress.processed / progress.total : 0;
  return (
    <Card className="grid max-w-xl gap-3">
      <p className="text-sm font-medium">Conferindo as linhas com a sua base…</p>
      <ProgressBar value={ratio} label="Progresso da importação" />
      <p className="tabular text-muted-foreground text-sm">
        {progress.processed} de {progress.total || '…'} linhas
      </p>
      {error && (
        <div role="alert" className="grid gap-2">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Tentar de novo
          </Button>
        </div>
      )}
    </Card>
  );
}
