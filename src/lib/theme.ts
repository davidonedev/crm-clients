export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'theme';

/**
 * Roda no <head> antes da primeira pintura, para a página já abrir no tema certo (sem flash).
 * Usa a escolha salva; sem escolha, segue o tema do sistema.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})();`;

export function nextTheme(current: string | undefined): Theme {
  return current === 'dark' ? 'light' : 'dark';
}
