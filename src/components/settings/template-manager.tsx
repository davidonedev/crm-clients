'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { deleteTemplateAction, saveTemplateAction } from '@/app/(app)/modelos/actions';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Card, Input, Select } from '@/components/ui/field';
import { CHANNEL_LABEL } from '@/lib/labels';
import { renderTemplate } from '@/lib/message-template';
import type { Channel } from '@/generated/prisma/client';

export interface TemplateItem {
  id: string;
  name: string;
  channel: Channel;
  body: string;
}

interface Values {
  name: string;
  channel: Channel;
  body: string;
}

const SAMPLE = { nome: 'Padaria do João', cidade: 'Recife', categoria: 'Padaria' };

function TemplateForm({ template, onDone }: { template: TemplateItem | null; onDone: () => void }) {
  const { register, handleSubmit, control } = useForm<Values>({
    defaultValues: template ?? { name: '', channel: 'WHATSAPP', body: '' },
  });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const body = useWatch({ control, name: 'body' });

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const result = await saveTemplateAction(template?.id ?? null, values);
      if (!result.ok) return setError(result.error);
      onDone();
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <label className="text-muted-foreground grid gap-1 text-xs font-medium">
        Nome
        <Input {...register('name')} required maxLength={60} placeholder="Ex.: Primeiro contato" />
      </label>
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
        Mensagem (use {'{nome}'}, {'{cidade}'}, {'{categoria}'})
        <textarea
          {...register('body')}
          required
          rows={4}
          maxLength={1000}
          className="border-border bg-surface rounded-lg border px-3 py-2 text-sm"
        />
      </label>
      {body && (
        <p className="bg-muted text-muted-foreground rounded-lg px-3 py-2 text-xs">
          <span className="font-medium">Prévia:</span> {renderTemplate(body, SAMPLE)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : 'Salvar'}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function TemplateManager({ templates }: { templates: TemplateItem[] }) {
  const [editing, setEditing] = useState<TemplateItem | 'new' | null>(null);
  const [pending, startTransition] = useTransition();

  function remove(template: TemplateItem) {
    if (!window.confirm(`Excluir o modelo "${template.name}"?`)) return;
    startTransition(async () => {
      await deleteTemplateAction(template.id);
    });
  }

  return (
    <>
      <div className="mb-4">
        <Button onClick={() => setEditing('new')}>
          <Plus className="size-4" aria-hidden />
          Novo modelo
        </Button>
      </div>
      {templates.length === 0 ? (
        <p className="border-border bg-surface text-muted-foreground rounded-xl border border-dashed px-6 py-12 text-center text-sm">
          Nenhum modelo ainda. Crie um para abrir o WhatsApp com a mensagem pronta.
        </p>
      ) : (
        <ul className="grid gap-3">
          {templates.map((template) => (
            <li key={template.id}>
              <Card className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0">
                  <p className="font-medium">
                    {template.name}{' '}
                    <span className="text-muted-foreground text-xs font-normal">
                      {CHANNEL_LABEL[template.channel]}
                    </span>
                  </p>
                  <p className="text-muted-foreground mt-1 max-w-[65ch] text-sm break-words whitespace-pre-wrap">
                    {template.body}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => setEditing(template)}>
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    aria-label={`Excluir ${template.name}`}
                    onClick={() => remove(template)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <Dialog
          open
          onClose={() => setEditing(null)}
          title={editing === 'new' ? 'Novo modelo' : 'Editar modelo'}
        >
          <TemplateForm
            template={editing === 'new' ? null : editing}
            onDone={() => setEditing(null)}
          />
        </Dialog>
      )}
    </>
  );
}
