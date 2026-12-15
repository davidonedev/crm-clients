'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { setDecisionAction, setTabDecisionAction } from '@/app/(app)/importar/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, Select } from '@/components/ui/field';
import { formatPhone } from '@/lib/format';
import { leadBadge } from '@/lib/lead-badge';
import { DECISION_LABEL, MATCH_RULE_LABEL } from '@/lib/labels';
import type { Decision } from '@/generated/prisma/client';
import type { ReviewRow, ReviewTab } from '@/server/import/review';

interface Props {
  batchId: string;
  tab: ReviewTab;
  rows: ReviewRow[];
  total: number;
  editable: boolean;
}

const ALL_DECISIONS = Object.keys(DECISION_LABEL) as Decision[];

export function ReviewTable({ batchId, tab, rows, total, editable }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDecision, setBulkDecision] = useState<Decision>('SKIP');
  const [message, setMessage] = useState<string | null>(null);
  const decidable = editable && rows.some((row) => row.allowed.length > 1);

  function report(
    result: { ok: true; updated: number; skipped: number } | { ok: false; error: string },
  ) {
    if (!result.ok) return setMessage(result.error);
    setMessage(
      result.skipped > 0
        ? `${result.updated} atualizadas. ${result.skipped} não aceitam essa ação (ex.: lead "Não contatar").`
        : `${result.updated} atualizadas.`,
    );
    setSelected(new Set());
    router.refresh();
  }

  function decideRows(rowIds: string[], decision: Decision) {
    startTransition(async () => report(await setDecisionAction(batchId, { rowIds, decision })));
  }

  function decideTab() {
    startTransition(async () =>
      report(await setTabDecisionAction(batchId, { tab, decision: bulkDecision })),
    );
  }

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  if (rows.length === 0) {
    return (
      <p className="border-border bg-surface text-muted-foreground rounded-xl border border-dashed px-6 py-12 text-center text-sm">
        Nenhuma linha nesta aba.
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      {decidable && (
        <Card className="flex flex-wrap items-center gap-3 p-3">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              aria-label="Selecionar todas as linhas desta página"
              checked={selected.size === rows.length}
              onChange={(e) =>
                setSelected(e.target.checked ? new Set(rows.map((row) => row.id)) : new Set())
              }
            />
            {selected.size > 0 ? `${selected.size} selecionadas` : 'Selecionar página'}
          </label>
          <Select
            aria-label="Ação em massa"
            value={bulkDecision}
            onChange={(e) => setBulkDecision(e.target.value as Decision)}
            className="w-52"
          >
            {ALL_DECISIONS.map((decision) => (
              <option key={decision} value={decision}>
                {DECISION_LABEL[decision]}
              </option>
            ))}
          </Select>
          <Button
            variant="outline"
            size="sm"
            disabled={pending || selected.size === 0}
            onClick={() => decideRows([...selected], bulkDecision)}
          >
            Aplicar aos selecionados
          </Button>
          <Button variant="outline" size="sm" disabled={pending} onClick={decideTab}>
            Aplicar a toda a aba ({total})
          </Button>
          {message && (
            <span role="status" className="text-muted-foreground text-sm">
              {message}
            </span>
          )}
        </Card>
      )}

      <ul className="grid gap-2">
        {rows.map((row) => (
          <li key={row.id} className="border-border bg-surface rounded-xl border p-4">
            <div className="flex flex-wrap items-start gap-3">
              {decidable && (
                <input
                  type="checkbox"
                  aria-label={`Selecionar linha ${row.rowNumber}`}
                  className="mt-1"
                  checked={selected.has(row.id)}
                  onChange={() => toggle(row.id)}
                />
              )}
              <div className="min-w-0 flex-1">
                <RowBody row={row} />
              </div>
              <div className="shrink-0">
                <DecisionControl
                  row={row}
                  editable={editable}
                  disabled={pending}
                  onChange={(d) => decideRows([row.id], d)}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SheetData({ row }: { row: ReviewRow }) {
  const { sheet } = row;
  return (
    <>
      <div className="font-medium">{sheet.name || '(sem nome)'}</div>
      <div className="text-muted-foreground text-xs">
        {[
          sheet.phone && formatPhone(sheet.phone),
          sheet.category,
          [sheet.city, sheet.state].filter(Boolean).join('/'),
        ]
          .filter(Boolean)
          .join(' · ') || 'Sem dados de contato'}
        <span className="tabular"> · linha {row.rowNumber}</span>
      </div>
    </>
  );
}

function RowBody({ row }: { row: ReviewRow }) {
  const lead = row.lead;

  if (row.matchStatus === 'INVALID') {
    return (
      <>
        <SheetData row={row} />
        <p className="mt-1 text-sm text-red-600 dark:text-red-400">{row.invalidReason}</p>
      </>
    );
  }

  if (row.matchStatus === 'IN_FILE_DUPLICATE') {
    return (
      <>
        <SheetData row={row} />
        <p className="text-muted-foreground mt-1 text-sm">
          Repete a linha {row.matchedRowNumber}
          {row.matchRule && ` (${MATCH_RULE_LABEL[row.matchRule] ?? row.matchRule})`}. Só a primeira
          é importada.
        </p>
      </>
    );
  }

  if (row.matchStatus === 'POSSIBLE_DUPLICATE' && lead) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="text-muted-foreground mb-1 text-xs font-medium tracking-wide uppercase">
            Na planilha
          </p>
          <SheetData row={row} />
        </div>
        <div className="sm:border-border sm:border-l sm:pl-4">
          <p className="text-muted-foreground mb-1 flex items-center gap-2 text-xs font-medium tracking-wide uppercase">
            Já na base
            {row.matchScore !== null && (
              <Badge tone="warning" className="tracking-normal normal-case">
                {Math.round(row.matchScore * 100)}% parecido
              </Badge>
            )}
          </p>
          <Link
            href={`/leads/${lead.id}`}
            className="font-medium underline-offset-2 hover:underline"
          >
            {lead.name}
          </Link>
          <div className="text-muted-foreground text-xs">
            {[lead.phone && formatPhone(lead.phone), lead.category, lead.city]
              .filter(Boolean)
              .join(' · ')}
          </div>
          <LeadBadge lead={lead} />
        </div>
      </div>
    );
  }

  return (
    <>
      <SheetData row={row} />
      {lead && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <LeadBadge lead={lead} />
          <Link href={`/leads/${lead.id}`} className="text-xs underline underline-offset-2">
            Ver ficha de {lead.name}
          </Link>
          {row.matchRule && (
            <span className="text-muted-foreground text-xs">
              ({MATCH_RULE_LABEL[row.matchRule] ?? row.matchRule})
            </span>
          )}
        </div>
      )}
    </>
  );
}

function LeadBadge({ lead }: { lead: NonNullable<ReviewRow['lead']> }) {
  const badge = leadBadge({
    ...lead,
    lastContactedAt: lead.lastContactedAt ? new Date(lead.lastContactedAt) : null,
  });
  return (
    <Badge tone={badge.tone} className="mt-1.5 whitespace-normal">
      {badge.text}
    </Badge>
  );
}

function DecisionControl({
  row,
  editable,
  disabled,
  onChange,
}: {
  row: ReviewRow;
  editable: boolean;
  disabled: boolean;
  onChange: (decision: Decision) => void;
}) {
  if (!editable || row.allowed.length <= 1) {
    return <Badge tone="neutral">{row.decision ? DECISION_LABEL[row.decision] : 'Ignorar'}</Badge>;
  }
  const needsChoice = row.decision === null;
  return (
    <Select
      aria-label={`Decisão da linha ${row.rowNumber}`}
      value={row.decision ?? ''}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as Decision)}
      className={needsChoice ? 'w-48 border-amber-500' : 'w-48'}
    >
      {needsChoice && (
        <option value="" disabled>
          Escolha uma ação…
        </option>
      )}
      {row.allowed.map((decision) => (
        <option key={decision} value={decision}>
          {DECISION_LABEL[decision]}
        </option>
      ))}
    </Select>
  );
}
