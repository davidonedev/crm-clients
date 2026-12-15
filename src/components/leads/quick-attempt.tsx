'use client';

import { PenLine } from 'lucide-react';
import { useState } from 'react';
import { InteractionForm } from '@/components/lead/forms';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import type { Stage } from '@/generated/prisma/client';

/** Registro rápido da tentativa direto na lista do dia, sem abrir a ficha. */
export function QuickAttempt({
  leadId,
  name,
  stage,
}: {
  leadId: string;
  name: string;
  stage: Stage;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Registrar tentativa com ${name}`}
        onClick={() => setOpen(true)}
      >
        <PenLine className="size-4" aria-hidden />
        Registrar
      </Button>
      {open && (
        <Dialog open onClose={() => setOpen(false)} title={`Tentativa com ${name}`}>
          <InteractionForm leadId={leadId} stage={stage} onDone={() => setOpen(false)} />
        </Dialog>
      )}
    </>
  );
}
