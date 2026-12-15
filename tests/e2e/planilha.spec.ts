import { expect, test } from '@playwright/test';
import { resetAndSeed } from './db';

test.beforeEach(() => {
  resetAndSeed();
});

test('planilha: escolher o status salva e persiste', async ({ page }) => {
  await page.goto('/planilha?q=pizzaria do joao');
  await expect(page.getByRole('heading', { name: 'Planilha de prospecção' })).toBeVisible();

  await page.getByLabel('Status de Pizzaria do João').selectOption('Website fechado');
  await expect(page.getByText('Salvo')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Status de Pizzaria do João')).toHaveValue('Website fechado');

  // filtro por status
  await page.goto('/planilha?status=Website fechado');
  await expect(page.getByRole('link', { name: 'Pizzaria do João', exact: true })).toBeVisible();
});
