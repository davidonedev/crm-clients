'use client';

import { useState, useTransition } from 'react';
import { updateProspectAction } from '@/app/(app)/planilha/actions';
import { Select } from '@/components/ui/field';
import { cn } from '@/lib/utils';

type Saved = 'idle' | 'saving' | 'saved' | 'error';

function SaveHint({ state, error }: { state: Saved; error: string | null }) {
  return (
    <span aria-live="polite" className="text-muted-foreground block h-4 text-xs">
      {state === 'saving' && 'Salvando…'}
      {state === 'saved' && 'Salvo'}
      {state === 'error' && <span className="text-red-600 dark:text-red-400">{error}</span>}
    </span>
  );
}

/** Menu de status da prospecção: salva ao escolher. */
export function StatusSelect({
  leadId,
  name,
  status,
  statuses,
  className,
}: {
  leadId: string;
  name: string;
  status: string | null;
  statuses: string[];
  className?: string;
}) {
  const [value, setValue] = useState(status ?? '');
  const [state, setState] = useState<Saved>('idle');
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const options = value && !statuses.includes(value) ? [value, ...statuses] : statuses;

  function change(next: string) {
    const previous = value;
    setValue(next);
    setState('saving');
    startTransition(async () => {
      const result = await updateProspectAction(leadId, { status: next || null });
      if (result.ok) return setState('saved');
      setValue(previous);
      setError(result.error);
      setState('error');
    });
  }

  return (
    <div className={cn('min-w-48', className)}>
      <Select
        aria-label={`Status de ${name}`}
        value={value}
        onChange={(event) => change(event.target.value)}
      >
        <option value="">Sem status</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </Select>
      <SaveHint state={state} error={error} />
    </div>
  );
}

/** Comentário livre sobre o lead e o andamento: salva ao sair do campo. */
export function CommentBox({
  leadId,
  name,
  comment,
  className,
}: {
  leadId: string;
  name: string;
  comment: string | null;
  className?: string;
}) {
  const [value, setValue] = useState(comment ?? '');
  const [saved, setSaved] = useState(comment ?? '');
  const [state, setState] = useState<Saved>('idle');
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function save() {
    if (value.trim() === saved.trim()) return;
    setState('saving');
    startTransition(async () => {
      const result = await updateProspectAction(leadId, { comment: value });
      if (result.ok) {
        setSaved(value);
        return setState('saved');
      }
      setError(result.error);
      setState('error');
    });
  }

  return (
    <div className={cn('min-w-64', className)}>
      <textarea
        aria-label={`Comentário sobre ${name}`}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          if (state !== 'idle') setState('idle');
        }}
        onBlur={save}
        rows={2}
        maxLength={2000}
        placeholder="Como foi o contato?"
        className="border-border bg-surface placeholder:text-muted-foreground w-full resize-y rounded-lg border px-3 py-2 text-sm"
      />
      <SaveHint state={state} error={error} />
    </div>
  );
}
