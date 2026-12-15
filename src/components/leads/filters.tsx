import Link from 'next/link';
import { Download, Search } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/field';
import { filtersToQuery, hasActiveFilters, type LeadFilters } from '@/lib/lead-filters';
import { STAGE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { NO_STATUS, type getFilterOptions } from '@/server/leads/list';

type Options = Awaited<ReturnType<typeof getFilterOptions>>;

const labelClass = 'text-muted-foreground grid gap-1 text-xs font-medium';

/** Formulário GET: os filtros ficam na URL (compartilháveis, voltam com o botão do navegador). */
export function LeadFilterBar({
  filters,
  options,
  statuses,
  basePath = '/leads',
}: {
  filters: LeadFilters;
  options: Options;
  statuses: string[];
  basePath?: string;
}) {
  const exportQuery = filtersToQuery(filters);
  return (
    <form
      action={basePath}
      role="search"
      aria-label="Filtrar leads"
      className="border-border bg-surface mb-4 grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <label className={cn(labelClass, 'lg:col-span-2')}>
        Buscar por nome
        <span className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input name="q" defaultValue={filters.q} placeholder="Ex.: barbearia" className="pl-9" />
        </span>
      </label>
      <label className={labelClass}>
        Cidade
        <Select name="cidade" defaultValue={filters.cidade ?? ''}>
          <option value="">Todas</option>
          {options.cities.map((city) => (
            <option key={city}>{city}</option>
          ))}
        </Select>
      </label>
      <label className={labelClass}>
        Categoria
        <Select name="categoria" defaultValue={filters.categoria ?? ''}>
          <option value="">Todas</option>
          {options.categories.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </Select>
      </label>
      <label className={labelClass}>
        Etapa
        <Select name="etapa" defaultValue={filters.etapa ?? ''}>
          <option value="">Todas</option>
          {Object.entries(STAGE_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </label>
      <label className={labelClass}>
        Score mínimo
        <Input
          name="scoreMin"
          type="number"
          min={0}
          max={100}
          inputMode="numeric"
          defaultValue={filters.scoreMin}
          className="tabular"
        />
      </label>
      <label className={labelClass}>
        Lote de importação
        <Select name="lote" defaultValue={filters.lote ?? ''}>
          <option value="">Todos</option>
          {options.batches.map((batch) => (
            <option key={batch.id} value={batch.id}>
              {batch.fileName}
            </option>
          ))}
        </Select>
      </label>
      <label className={labelClass}>
        Status
        <Select name="status" defaultValue={filters.status ?? ''}>
          <option value="">Todos</option>
          <option value={NO_STATUS}>Sem status</option>
          {statuses.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </Select>
      </label>
      <label className={labelClass}>
        Etiqueta
        <Select name="tag" defaultValue={filters.tag ?? ''}>
          <option value="">Todas</option>
          {options.tags.map((tag) => (
            <option key={tag}>{tag}</option>
          ))}
        </Select>
      </label>
      <div className="flex items-end gap-3 lg:col-span-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="nunca" value="1" defaultChecked={filters.nunca} />
          Nunca contatado
        </label>
        <div className="ml-auto flex flex-wrap gap-2">
          {hasActiveFilters(filters) && (
            <Link href={basePath} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
              Limpar
            </Link>
          )}
          <a
            href={`/api/leads/export${exportQuery ? `?${exportQuery}` : ''}`}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            <Download className="size-4" aria-hidden />
            Exportar CSV
          </a>
          <button type="submit" className={buttonVariants({ size: 'sm' })}>
            Filtrar
          </button>
        </div>
      </div>
    </form>
  );
}
