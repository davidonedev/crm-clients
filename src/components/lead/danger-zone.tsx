'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  addTagAction,
  eraseLeadAction,
  removeTagAction,
  setDoNotContactAction,
} from '@/app/(app)/leads/[id]/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';

type ActionResult = { ok: true } | { ok: false; error: string };

function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run(work: () => Promise<ActionResult>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await work();
      if (!result.ok) return setError(result.error);
      if (after) after();
      else router.refresh();
    });
  }
  return { pending, error, run };
}

export function DoNotContactButton({ leadId, blocked }: { leadId: string; blocked: boolean }) {
  const { pending, error, run } = useAction();
  const [asking, setAsking] = useState(false);

  if (blocked) {
    return (
      <div className="grid gap-2">
        <p className="text-muted-foreground text-sm">
          Bloqueado: sem mensagens, fora das filas e não volta por importação.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={pending}
          onClick={() => run(() => setDoNotContactAction(leadId, false))}
        >
          Remover bloqueio
        </Button>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  }
  if (!asking) {
    return (
      <Button variant="outline" size="sm" className="w-fit" onClick={() => setAsking(true)}>
        Não contatar
      </Button>
    );
  }
  return (
    <div role="alertdialog" aria-label="Confirmar Não contatar" className="grid gap-2">
      <p className="text-sm">
        Bloquear mensagens, tirar das filas e impedir reimportação deste lead?
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
          Cancelar
        </Button>
        <Button
          size="sm"
          disabled={pending}
          onClick={() => run(() => setDoNotContactAction(leadId, true))}
        >
          Sim, bloquear
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export function EraseButton({ leadId }: { leadId: string }) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState('');

  if (!asking) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="w-fit text-red-600 dark:text-red-400"
        onClick={() => setAsking(true)}
      >
        Excluir dados a pedido
      </Button>
    );
  }
  return (
    <div role="alertdialog" aria-label="Confirmar exclusão de dados" className="grid gap-2">
      <p className="text-sm">
        Apaga o lead, o histórico e as tags. Só o hash do telefone fica numa lista de bloqueio. Não
        tem volta. Digite <strong>EXCLUIR</strong> para confirmar.
      </p>
      <Input value={text} onChange={(e) => setText(e.target.value)} aria-label="Digite EXCLUIR" />
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
          Cancelar
        </Button>
        <Button
          size="sm"
          disabled={pending || text.trim().toUpperCase() !== 'EXCLUIR'}
          onClick={() =>
            run(
              () => eraseLeadAction(leadId, text),
              () => router.push('/leads'),
            )
          }
        >
          {pending ? 'Excluindo…' : 'Excluir definitivamente'}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export function TagEditor({
  leadId,
  tags,
  suggestions,
}: {
  leadId: string;
  tags: { id: string; name: string }[];
  suggestions: string[];
}) {
  const router = useRouter();
  const { pending, error, run } = useAction();
  const [name, setName] = useState('');
  const free = suggestions.filter((s) => !tags.some((t) => t.name === s));

  return (
    <div className="grid gap-2">
      <ul className="flex flex-wrap gap-1.5">
        {tags.length === 0 && <li className="text-muted-foreground text-sm">Sem etiquetas.</li>}
        {tags.map((tag) => (
          <li
            key={tag.id}
            className="bg-muted flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5 text-xs font-medium"
          >
            {tag.name}
            <button
              type="button"
              aria-label={`Remover etiqueta ${tag.name}`}
              disabled={pending}
              onClick={() => run(() => removeTagAction(leadId, tag.id))}
              className="text-muted-foreground [@media(hover:hover)]:hover:bg-border grid size-5 place-items-center rounded-full"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addTagAction(leadId, name),
            () => {
              setName('');
              router.refresh();
            },
          );
        }}
        className="flex gap-2"
      >
        <Input
          list="tag-suggestions"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nova etiqueta"
          maxLength={40}
          aria-label="Nova etiqueta"
        />
        <datalist id="tag-suggestions">
          {free.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <Button
          type="submit"
          variant="outline"
          size="sm"
          disabled={pending || !name.trim()}
          className="h-9"
        >
          Adicionar
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
