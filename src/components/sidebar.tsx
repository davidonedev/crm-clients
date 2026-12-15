'use client';

import {
  BarChart3,
  CalendarCheck,
  Columns3,
  Table2,
  MessageSquareText,
  Settings,
  Upload,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ThemeToggle } from '@/components/theme-toggle';
import { cn } from '@/lib/utils';

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/hoje', label: 'Hoje', icon: CalendarCheck },
  { href: '/leads', label: 'Leads', icon: Users },
  { href: '/kanban', label: 'Kanban', icon: Columns3 },
  { href: '/planilha', label: 'Planilha', icon: Table2 },
  { href: '/importar', label: 'Importar', icon: Upload },
  { href: '/painel', label: 'Painel', icon: BarChart3 },
  { href: '/modelos', label: 'Modelos', icon: MessageSquareText },
  { href: '/configuracoes', label: 'Configurações', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="border-border bg-surface border-b md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:border-r md:border-b-0">
      <div className="flex items-center justify-between px-4 py-3 md:py-5">
        <div className="flex items-center gap-2">
          <span className="bg-primary text-primary-foreground grid size-7 place-items-center rounded-lg text-xs font-bold">
            CRM
          </span>
          <span className="text-sm font-semibold tracking-tight">Prospecção</span>
        </div>
        <ThemeToggle />
      </div>
      <nav
        aria-label="Principal"
        className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:pb-0"
      >
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-[background-color,color] duration-150',
                active
                  ? 'bg-muted text-foreground'
                  : 'text-muted-foreground [@media(hover:hover)]:hover:bg-muted/60 [@media(hover:hover)]:hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
