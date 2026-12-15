'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { saveSettingsAction } from '@/app/(app)/configuracoes/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/field';

interface Values {
  similarityThreshold: number;
  targetCategories: string;
  lostReasons: string;
  prospectStatuses: string;
}

const area = 'border-border bg-surface rounded-lg border px-3 py-2 text-sm';

export function SettingsForm({ initial }: { initial: Values }) {
  const { register, handleSubmit } = useForm<Values>({ defaultValues: initial });
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const onSubmit = handleSubmit((values) => {
    setStatus(null);
    startTransition(async () => {
      const result = await saveSettingsAction(values);
      if (!result.ok) return setStatus({ ok: false, text: result.error });
      setStatus({
        ok: true,
        text:
          result.recalculated === null
            ? 'Configurações salvas.'
            : `Configurações salvas. ${result.recalculated} ${result.recalculated === 1 ? 'score recalculado' : 'scores recalculados'}.`,
      });
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid max-w-xl gap-6">
      <label className="grid gap-1 text-sm font-medium">
        Limiar de similaridade de nomes
        <span className="text-muted-foreground text-xs font-normal">
          De 0,30 a 0,95. Quanto menor, mais leads parecidos aparecem como &ldquo;possível
          duplicado&rdquo; na importação. O padrão é 0,60.
        </span>
        <Input
          type="number"
          step="0.05"
          min={0.3}
          max={0.95}
          inputMode="decimal"
          className="tabular w-32"
          {...register('similarityThreshold', { valueAsNumber: true })}
        />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Categorias-alvo
        <span className="text-muted-foreground text-xs font-normal">
          Uma por linha. Leads dessas categorias ganham pontos no score. Ao salvar, todos os scores
          são recalculados.
        </span>
        <textarea rows={5} className={area} {...register('targetCategories')} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Status da prospecção
        <span className="text-muted-foreground text-xs font-normal">
          Uma por linha. São as opções do menu de status na Planilha (ex.: Não consegui contato,
          Website fechado).
        </span>
        <textarea rows={6} className={area} {...register('prospectStatuses')} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Motivos de perda
        <span className="text-muted-foreground text-xs font-normal">
          Uma por linha. Aparecem como sugestão ao marcar um lead como perdido.
        </span>
        <textarea rows={5} className={area} {...register('lostReasons')} />
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : 'Salvar configurações'}
        </Button>
        {status && (
          <p
            role={status.ok ? 'status' : 'alert'}
            className={
              status.ok
                ? 'text-sm text-emerald-700 dark:text-emerald-400'
                : 'text-sm text-red-600 dark:text-red-400'
            }
          >
            {status.text}
          </p>
        )}
      </div>
    </form>
  );
}
