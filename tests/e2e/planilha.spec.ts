import { expect, test } from '@playwright/test';
import { resetAndSeed } from './db';

test.beforeEach(() => {
  resetAndSeed();
});

test('planilha: escolher status e comentar salva e persiste', async ({ page }) => {
  await page.goto('/planilha?q=pizzaria do joao');
  await expect(page.getByRole('heading', { name: 'Planilha de prospecção' })).toBeVisible();

  await page.getByLabel('Status de Pizzaria do João').selectOption('Website fechado');
  await expect(page.getByText('Salvo')).toBeVisible();

  const comment = page.getByLabel('Comentário sobre Pizzaria do João');
  await comment.fill('Já tem agência, voltar em 6 meses');
  await comment.blur();
  await expect(page.getByText('Salvo')).toHaveCount(2);

  await page.reload();
  await expect(page.getByLabel('Status de Pizzaria do João')).toHaveValue('Website fechado');
  await expect(page.getByLabel('Comentário sobre Pizzaria do João')).toHaveValue(
    'Já tem agência, voltar em 6 meses',
  );

  // filtro por status
  await page.goto('/planilha?status=Website fechado');
  await expect(page.getByRole('link', { name: 'Pizzaria do João', exact: true })).toBeVisible();
});
