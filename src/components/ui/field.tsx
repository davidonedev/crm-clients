import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const control =
  'h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm placeholder:text-muted-foreground disabled:opacity-50';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(control, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(control, className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div className={cn('border-border bg-surface rounded-xl border p-5', className)} {...props} />
  );
}

/** Barra de progresso animada com transform (barata e interrompível), não com width. */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className="bg-muted h-2 w-full overflow-hidden rounded-full"
    >
      <div
        className="bg-primary h-full origin-left rounded-full transition-transform duration-200 ease-[var(--ease-out)]"
        style={{ transform: `scaleX(${clamped})` }}
      />
    </div>
  );
}
