'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, Input } from '@/components/ui/field';

export function UploadForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const file = form.get('file');
    if (!(file instanceof File) || file.size === 0) {
      setError('Escolha um arquivo .csv, .xlsx ou .xls.');
      return;
    }
    setSending(true);
    try {
      const response = await fetch('/api/import/upload', { method: 'POST', body: form });
      const body = (await response.json()) as { batchId?: string; error?: string };
      if (!response.ok || !body.batchId)
        throw new Error(body.error ?? 'Não foi possível enviar o arquivo.');
      router.push(`/importar/${body.batchId}/mapeamento`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar o arquivo.');
      setSending(false);
    }
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <label className="grid gap-1.5 text-sm font-medium">
          Planilha (CSV, XLSX ou XLS, até 20 MB)
          <Input
            name="file"
            type="file"
            accept=".csv,.xlsx,.xls"
            className="h-auto py-1.5"
            required
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Origem (opcional)
          <Input name="source" placeholder="Ex.: Apify, Google Maps SP" maxLength={80} />
        </label>
        <Button type="submit" disabled={sending}>
          {sending ? 'Enviando…' : 'Enviar e mapear colunas'}
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </Card>
  );
}
