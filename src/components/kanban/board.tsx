'use client';

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, useTransition, type FormEvent } from 'react';
import { changeStageAction } from '@/app/(app)/leads/[id]/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ReasonSuggestions } from '@/components/lead/forms';
import { Input } from '@/components/ui/field';
import { formatDate } from '@/lib/format';
import { isDraggableStage, planMove } from '@/lib/kanban';
import { STAGE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import type { Stage } from '@/generated/prisma/client';
import type { BoardColumn, BoardLead } from '@/server/leads/board';

const subscribeReducedMotion = (callback: () => void) => {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
};
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Pending {
  lead: BoardLead;
  to: Stage;
  kind: 'ask-reason' | 'ask-date';
}

export function Board({
  columns,
  lostReasons = [],
}: {
  columns: BoardColumn[];
  lostReasons?: string[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [overrides, setOverrides] = useState<Record<string, Stage>>({});
  const [seen, setSeen] = useState(columns);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const reduceMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false,
  );

  // Dados novos do servidor substituem os movimentos otimistas.
  if (seen !== columns) {
    setSeen(columns);
    setOverrides({});
  }

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const stageOf = (lead: BoardLead): Stage => overrides[lead.id] ?? lead.stage;
  const allLeads = columns.flatMap((column) => column.leads);
  const shown = columns.map((column) => {
    const leads = allLeads.filter((lead) => stageOf(lead) === column.stage);
    return { ...column, leads, total: column.total + leads.length - column.leads.length };
  });
  const active = activeId ? allLeads.find((lead) => lead.id === activeId) : null;

  function commit(
    lead: BoardLead,
    to: Stage,
    extra: { lostReason?: string; nextFollowUpAt?: string } = {},
  ) {
    setMessage(null);
    setOverrides((current) => ({ ...current, [lead.id]: to }));
    startTransition(async () => {
      const result = await changeStageAction(lead.id, { toStage: to, ...extra });
      if (!result.ok) {
        setOverrides((current) => {
          const { [lead.id]: _undone, ...rest } = current;
          void _undone;
          return rest;
        });
        setMessage(result.error);
        return;
      }
      router.refresh();
    });
  }

  function onDragEnd({ active: dragged, over }: DragEndEvent) {
    setActiveId(null);
    const lead = allLeads.find((item) => item.id === dragged.id);
    if (!lead || !over) return;
    const to = over.id as Stage;
    const plan = planMove(stageOf(lead), to);
    if (plan.kind === 'none') return;
    if (plan.kind === 'blocked') return setMessage(plan.message);
    if (plan.kind === 'direct') return commit(lead, to);
    setPending({ lead, to, kind: plan.kind });
  }

  function submitPending(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending) return;
    const data = new FormData(event.currentTarget);
    const value = String(data.get('value') ?? '').trim();
    if (!value) return;
    commit(
      pending.lead,
      pending.to,
      pending.kind === 'ask-reason' ? { lostReason: value } : { nextFollowUpAt: value },
    );
    setPending(null);
  }

  const nameOf = (id: string | number) => allLeads.find((lead) => lead.id === id)?.name ?? '';

  return (
    <>
      {message && (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {message}
        </p>
      )}
      <DndContext
        sensors={sensors}
        onDragStart={({ active: a }: DragStartEvent) => setActiveId(String(a.id))}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Para mover o card, pressione espaço, use as setas para escolher a coluna e espaço para soltar. Esc cancela.',
          },
          announcements: {
            onDragStart: ({ active: a }) => `Pegou o card ${nameOf(a.id)}.`,
            onDragOver: ({ over }) =>
              over ? `Sobre a coluna ${STAGE_LABEL[over.id as Stage]}.` : 'Fora das colunas.',
            onDragEnd: ({ active: a, over }) =>
              over
                ? `${nameOf(a.id)} solto em ${STAGE_LABEL[over.id as Stage]}.`
                : `${nameOf(a.id)} voltou ao lugar.`,
            onDragCancel: ({ active: a }) => `Movimento de ${nameOf(a.id)} cancelado.`,
          },
        }}
      >
        <div className="flex gap-3 overflow-x-auto pb-4">
          {shown.map((column) => (
            <Column
              key={column.stage}
              stage={column.stage}
              total={column.total}
              leads={column.leads}
            />
          ))}
        </div>
        <DragOverlay
          dropAnimation={
            reduceMotion ? null : { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
          }
        >
          {active ? <CardBody lead={active} overlay /> : null}
        </DragOverlay>
      </DndContext>

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={
          pending?.kind === 'ask-reason'
            ? 'Por que o lead foi perdido?'
            : 'Quando fazer o próximo contato?'
        }
      >
        {pending && (
          <form
            onSubmit={submitPending}
            className="grid gap-3"
            key={`${pending.lead.id}-${pending.to}`}
          >
            <p className="text-muted-foreground text-sm">
              {pending.lead.name} → {STAGE_LABEL[pending.to]}
            </p>
            {pending.kind === 'ask-reason' ? (
              <Input
                name="value"
                required
                autoFocus
                maxLength={200}
                placeholder="Ex.: Sem interesse"
                aria-label="Motivo da perda"
                list="lost-reasons"
              />
            ) : (
              <Input
                name="value"
                type="date"
                required
                autoFocus
                aria-label="Data do próximo follow-up"
              />
            )}
            <ReasonSuggestions reasons={lostReasons} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setPending(null)}>
                Cancelar
              </Button>
              <Button type="submit">Mover</Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}

function Column({ stage, total, leads }: { stage: Stage; total: number; leads: BoardLead[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage, disabled: !isDraggableStage(stage) });
  return (
    <section
      ref={setNodeRef}
      aria-label={`${STAGE_LABEL[stage]}, ${total} leads`}
      className={cn(
        'bg-muted/40 flex w-64 shrink-0 flex-col rounded-xl border transition-colors duration-150',
        isOver ? 'border-primary' : 'border-border',
      )}
    >
      <header className="flex items-center justify-between px-3 py-2.5">
        <h2 className="text-sm font-semibold">{STAGE_LABEL[stage]}</h2>
        <span className="tabular text-muted-foreground text-xs">{total}</span>
      </header>
      <ul className="grid max-h-[calc(100vh-15rem)] min-h-16 content-start gap-2 overflow-y-auto px-2 pb-2">
        {leads.map((lead) => (
          <DraggableCard key={lead.id} lead={lead} stage={stage} />
        ))}
      </ul>
    </section>
  );
}

function DraggableCard({ lead, stage }: { lead: BoardLead; stage: Stage }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
    disabled: !isDraggableStage(stage),
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn('touch-manipulation', isDragging && 'opacity-40')}
      {...attributes}
      {...listeners}
    >
      <CardBody lead={lead} />
    </li>
  );
}

function CardBody({ lead, overlay = false }: { lead: BoardLead; overlay?: boolean }) {
  const due = lead.nextFollowUpAt ? new Date(lead.nextFollowUpAt) : null;
  const late = due !== null && due.getTime() < new Date().setHours(0, 0, 0, 0);
  return (
    <div
      className={cn(
        'border-border bg-surface rounded-lg border p-3 text-sm select-none',
        overlay && 'rotate-1 cursor-grabbing shadow-lg',
      )}
    >
      <Link
        href={`/leads/${lead.id}`}
        draggable={false}
        className="font-medium underline-offset-2 [@media(hover:hover)]:hover:underline"
      >
        {lead.name}
      </Link>
      <p className="text-muted-foreground mt-0.5 text-xs">
        {[lead.category, lead.city].filter(Boolean).join(' · ')}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <Badge tone="neutral" className="tabular">
          Score {lead.score}
        </Badge>
        {due && (
          <span
            className={cn(
              'tabular text-xs',
              late ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted-foreground',
            )}
          >
            {formatDate(due)}
          </span>
        )}
      </div>
    </div>
  );
}
