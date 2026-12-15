'use client';

import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { nextTheme, THEME_STORAGE_KEY } from '@/lib/theme';

/**
 * Os dois ícones ficam no HTML e o CSS escolhe qual mostrar (variante `dark:`),
 * então não há estado em JS nem diferença entre servidor e cliente na hidratação.
 */
export function ThemeToggle() {
  function toggle() {
    const theme = nextTheme(document.documentElement.dataset.theme);
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Armazenamento bloqueado: o tema vale só até recarregar a página.
    }
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      aria-label="Alternar entre tema claro e escuro"
      title="Alternar tema"
      className="size-8 px-0"
    >
      <Moon className="size-4 dark:hidden" aria-hidden />
      <Sun className="hidden size-4 dark:block" aria-hidden />
    </Button>
  );
}
