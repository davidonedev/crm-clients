'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { confirmBatchAction, undoBatchAction } from '@/app/(app)/importar/actions';
import { Button } from '@/components/ui/button';

export function ConfirmButton({ batchId, pending }: { batchId: string; pending: number }) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const blocked = pending > 0;

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await confirmBatchAction(batchId);
      if (!result.ok) return setError(result.error);
      router.refresh();
    });
  }

  return (
    <div className="grid justify-items-end gap-1">
      <Button onClick={confirm} disabled={busy || blocked}>
        {busy ? 'Gravando…' : 'Confirmar importação'}
      </Button>
      {blocked && (
        <p className="text-muted-foreground text-xs">
          Decida os possíveis duplicados para confirmar.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export function UndoButton({ batchId, removable }: { batchId: string; removable: number }) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function undo() {
    startTransition(async () => {
      const result = await undoBatchAction(batchId);
      setAsking(false);
      if (!result.ok) return setMessage(result.error);
      router.refresh();
    });
  }

  if (!asking) {
    return (
      <div className="grid justify-items-end gap-1">
        <Button variant="outline" onClick={() => setAsking(true)}>
          Desfazer lote
        </Button>
        {message && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {message}
          </p>
        )}
      </div>
    );
  }
  return (
    <div
      role="alertdialog"
      aria-label="Confirmar desfazer lote"
      className="grid max-w-sm justify-items-end gap-2 text-right"
    >
      <p className="text-sm">
        Remover os {removable} leads criados por este lote? Leads que já tiveram contato são
        mantidos.
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" onClick={() => setAsking(false)} disabled={busy}>
          Cancelar
        </Button>
        <Button size="sm" onClick={undo} disabled={busy}>
          {busy ? 'Removendo…' : 'Sim, desfazer'}
        </Button>
      </div>
    </div>
  );
}
