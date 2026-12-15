import { describe, expect, it } from 'vitest';
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY, nextTheme } from '@/lib/theme';

describe('theme', () => {
  it('alterna entre claro e escuro', () => {
    expect(nextTheme('light')).toBe('dark');
    expect(nextTheme('dark')).toBe('light');
    expect(nextTheme(undefined)).toBe('dark');
  });

  it('o script inicial lê a chave salva e cai no tema do sistema', () => {
    expect(THEME_INIT_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_INIT_SCRIPT).toContain('prefers-color-scheme: dark');
    expect(() => new Function(THEME_INIT_SCRIPT)).not.toThrow();
  });

  it('o script aplica o tema salvo e, sem escolha, o do sistema', () => {
    const run = (saved: string | null, systemDark: boolean) => {
      const root = { dataset: {} as Record<string, string> };
      new Function('localStorage', 'matchMedia', 'document', THEME_INIT_SCRIPT)(
        { getItem: () => saved },
        () => ({ matches: systemDark }),
        { documentElement: root },
      );
      return root.dataset.theme;
    };
    expect(run('light', true)).toBe('light');
    expect(run('dark', false)).toBe('dark');
    expect(run(null, true)).toBe('dark');
    expect(run('lixo', false)).toBe('light');
  });
});
