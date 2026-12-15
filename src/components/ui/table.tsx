import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <div className="border-border bg-surface overflow-x-auto rounded-xl border">
      <table className={cn('w-full text-left text-sm', className)} {...props} />
    </div>
  );
}

export function Th({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      className={cn(
        'border-border text-muted-foreground border-b px-4 py-2.5 text-xs font-medium tracking-wide uppercase',
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: ComponentProps<'td'>) {
  return (
    <td
      className={cn('border-border border-b px-4 py-3 align-middle last:border-b-0', className)}
      {...props}
    />
  );
}

export function Tr({ className, ...props }: ComponentProps<'tr'>) {
  return (
    <tr
      className={cn(
        '[@media(hover:hover)]:hover:bg-muted/60 transition-colors duration-150 [&:last-child>td]:border-b-0',
        className,
      )}
      {...props}
    />
  );
}
