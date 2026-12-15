'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { changeStageAction, logInteractionAction } from '@/app/(app)/leads/[id]/actions';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { CHANNEL_LABEL, OUTCOME_LABEL, STAGE_LABEL } from '@/lib/labels';
import { isOpenStage } from '@/lib/stage-rules';
import type { Channel, Outcome, Stage } from '@/generated/prisma/client';

type ActionResult = { ok: true } | { ok: false; error: string };

function useSubmit(onDone?: () => void) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function submit(work: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      const result = await work();
      if (!result.ok) return setError(result.error);
      onDone?.();
      router.refresh();
    });
  }
  return { pending, error, submit };
}

function FormError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="text-sm text-red-600 dark:text-red-400">
      {message}
    </p>
  ) : null;
}

interface InteractionValues {
  channel: Channel;
  outcome: Outcome;
  notes: string;
  nextFollowUpAt: string;
}

/** Registrar tentativa de contato. Se o lead ainda é NEW, a data do próximo follow-up é obrigatória. */
export function InteractionForm({
  leadId,
  stage,
  onDone,
}: {
  leadId: string;
  stage: Stage;
  onDone?: () => void;
}) {
  const { register, handleSubmit, reset } = useForm<InteractionValues>({
    defaultValues: { channel: 'WHATSAPP', outcome: 'NO_ANSWER', notes: '', nextFollowUpAt: '' },
  });
  const { pending, error, submit } = useSubmit(() => {
    reset();
    onDone?.();
  });
  const mustSchedule = stage === 'NEW';

  return (
    <form
      onSubmit={handleSubmit((values) => submit(() => logInteractionAction(leadId, values)))}
      className="grid gap-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="text-muted-foreground grid gap-1 text-xs font-medium">
          Canal
          <Select {...register('channel')}>
            {Object.entries(CHANNEL_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
        <label className="text-muted-foreground grid gap-1 text-xs font-medium">
          Resultado
          <Select {...register('outcome')}>
            {Object.entries(OUTCOME_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <label className="text-muted-foreground grid gap-1 text-xs font-medium">
        Próximo follow-up{mustSchedule && ' (obrigatório)'}
        <Input type="date" required={mustSchedule} {...register('nextFollowUpAt')} />
      </label>
      <label className="text-muted-foreground grid gap-1 text-xs font-medium">
        Observações
        <textarea
          {...register('notes')}
          rows={3}
          maxLength={2000}
          className="border-border bg-surface rounded-lg border px-3 py-2 text-sm"
        />
      </label>
      <FormError message={error} />
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? 'Salvando…' : 'Registrar tentativa'}
      </Button>
    </form>
  );
}

/** Sugestões de motivo de perda (Configurações); o campo continua livre. */
export function ReasonSuggestions({ reasons }: { reasons: string[] }) {
  return (
    <datalist id="lost-reasons">
      {reasons.map((reason) => (
        <option key={reason} value={reason} />
      ))}
    </datalist>
  );
}

interface StageValues {
  toStage: Stage;
  lostReason: string;
  nextFollowUpAt: string;
}

/** Mudar etapa: pede motivo ao marcar como perdido e a data do follow-up ao sair de NEW. */
export function StageForm({
  leadId,
  stage,
  lostReasons = [],
}: {
  leadId: string;
  stage: Stage;
  lostReasons?: string[];
}) {
  const options = (Object.keys(STAGE_LABEL) as Stage[]).filter(
    (s) => s !== stage && s !== 'DO_NOT_CONTACT',
  );
  const { register, handleSubmit, control } = useForm<StageValues>({
    defaultValues: { toStage: options[0], lostReason: '', nextFollowUpAt: '' },
  });
  const { pending, error, submit } = useSubmit();
  const toStage = useWatch({ control, name: 'toStage' });
  const needsDate = stage === 'NEW' && isOpenStage(toStage);

  return (
    <form
      onSubmit={handleSubmit((values) => submit(() => changeStageAction(leadId, values)))}
      className="grid gap-3"
    >
      <label className="text-muted-foreground grid gap-1 text-xs font-medium">
        Nova etapa
        <Select {...register('toStage')}>
          {options.map((value) => (
            <option key={value} value={value}>
              {STAGE_LABEL[value]}
            </option>
          ))}
        </Select>
      </label>
      {toStage === 'LOST' && (
        <label className="text-muted-foreground grid gap-1 text-xs font-medium">
          Motivo da perda (obrigatório)
          <Input
            {...register('lostReason')}
            required
            maxLength={200}
            placeholder="Ex.: Sem interesse"
            list="lost-reasons"
          />
        </label>
      )}
      {(needsDate || isOpenStage(toStage)) && (
        <label className="text-muted-foreground grid gap-1 text-xs font-medium">
          Próximo follow-up{needsDate && ' (obrigatório)'}
          <Input type="date" required={needsDate} {...register('nextFollowUpAt')} />
        </label>
      )}
      <ReasonSuggestions reasons={lostReasons} />
      <FormError message={error} />
      <Button type="submit" variant="outline" disabled={pending} className="w-fit">
        {pending ? 'Salvando…' : 'Mudar etapa'}
      </Button>
    </form>
  );
}
