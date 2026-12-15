'use client';

import { useState } from 'react';
import { useForm, useWatch, type Control, type UseFormRegister } from 'react-hook-form';
import { saveMappingAction } from '@/app/(app)/importar/actions';
import { ProcessingRunner } from '@/components/import/processing-runner';
import { Button } from '@/components/ui/button';
import { Card, Input, Select } from '@/components/ui/field';
import {
  FIELD_LABEL,
  IMPORT_FIELDS,
  type ColumnMap,
  type ImportField,
} from '@/server/import/mapping';

interface Props {
  batchId: string;
  headers: string[];
  sampleRows: Record<string, string>[];
  suggested: ColumnMap;
  templates: { id: string; name: string; columnMap: ColumnMap }[];
}

type FormValues = Record<ImportField, string> & { saveTemplate: boolean; templateName: string };

export function MappingForm({ batchId, headers, sampleRows, suggested, templates }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const { register, handleSubmit, control, setValue } = useForm<FormValues>({
    defaultValues: {
      ...(Object.fromEntries(
        IMPORT_FIELDS.map((field) => [field, suggested[field] ?? '']),
      ) as Record<ImportField, string>),
      saveTemplate: false,
      templateName: '',
    },
  });
  const saveTemplate = useWatch({ control, name: 'saveTemplate' });

  function applyTemplate(templateId: string) {
    const template = templates.find((item) => item.id === templateId);
    if (!template) return;
    for (const field of IMPORT_FIELDS) {
      const column = template.columnMap[field];
      setValue(field, column && headers.includes(column) ? column : '');
    }
  }

  async function onSubmit(values: FormValues) {
    setError(null);
    const map = Object.fromEntries(IMPORT_FIELDS.map((field) => [field, values[field]]));
    const result = await saveMappingAction(batchId, {
      map,
      saveTemplateAs: values.saveTemplate ? values.templateName : undefined,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setProcessing(true);
  }

  if (processing) return <ProcessingRunner batchId={batchId} />;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
      {templates.length > 0 && (
        <Card className="grid gap-1.5 sm:max-w-sm">
          <label htmlFor="template" className="text-sm font-medium">
            Usar um mapeamento salvo
          </label>
          <Select id="template" defaultValue="" onChange={(e) => applyTemplate(e.target.value)}>
            <option value="">Sugestão automática</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </Select>
        </Card>
      )}

      <Card className="p-0">
        <ul className="divide-border divide-y">
          {IMPORT_FIELDS.map((field) => (
            <FieldRow
              key={field}
              field={field}
              control={control}
              register={register}
              headers={headers}
              sampleRows={sampleRows}
            />
          ))}
        </ul>
      </Card>

      <Card className="grid gap-3 sm:max-w-xl">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" {...register('saveTemplate')} />
          Salvar este mapeamento para as próximas planilhas
        </label>
        {saveTemplate && (
          <Input
            {...register('templateName')}
            placeholder="Nome do mapeamento (ex.: Apify)"
            maxLength={80}
          />
        )}
      </Card>

      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <div>
        <Button type="submit">Conferir com a minha base</Button>
      </div>
    </form>
  );
}

function FieldRow({
  field,
  control,
  register,
  headers,
  sampleRows,
}: {
  field: ImportField;
  control: Control<FormValues>;
  register: UseFormRegister<FormValues>;
  headers: string[];
  sampleRows: Record<string, string>[];
}) {
  const column = useWatch({ control, name: field });
  const samples = column ? sampleRows.map((row) => row[column]).filter(Boolean) : [];
  return (
    <li className="grid gap-2 px-5 py-3 sm:grid-cols-[14rem_16rem_1fr] sm:items-center">
      <label htmlFor={`field-${field}`} className="text-sm font-medium">
        {FIELD_LABEL[field]}
        {field === 'name' && <span className="text-red-600 dark:text-red-400"> *</span>}
      </label>
      <Select id={`field-${field}`} {...register(field)}>
        <option value="">Não importar</option>
        {headers.map((header) => (
          <option key={header} value={header}>
            {header}
          </option>
        ))}
      </Select>
      <p className="text-muted-foreground truncate text-xs" title={samples.join(' · ')}>
        {samples.length > 0 ? samples.join(' · ') : '—'}
      </p>
    </li>
  );
}
