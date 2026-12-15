'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Modal sobre o <dialog> nativo: foco preso, Esc fecha e leitor de tela entende sem ARIA extra.
 * Entra com escala 0,95 + opacidade (nunca de zero), 200ms ease-out; modais ficam centralizados.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="dialog-title"
      className="app-dialog border-border bg-surface text-foreground m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl border p-5"
    >
      <h2 id="dialog-title" className="mb-3 text-base font-semibold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
