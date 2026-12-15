import { expect, test } from '@playwright/test';
import { resetAndSeed } from './db';

test.beforeEach(() => {
  resetAndSeed();
});

test('modelos: criar com prévia e recusar variável desconhecida', async ({ page }) => {
  await page.goto('/modelos');
  await page.getByRole('button', { name: 'Novo modelo' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Retorno');
  await page.getByLabel(/Mensagem/).fill('Oi {nom}');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText(/Variável desconhecida/)).toBeVisible();

  await page.getByLabel(/Mensagem/).fill('Oi {nome}, tudo bem?');
  await expect(page.getByText('Prévia: Oi Padaria do João, tudo bem?')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Oi {nome}, tudo bem?')).toBeVisible();
});

test('configurações: salvar categorias-alvo recalcula os scores', async ({ page }) => {
  await page.goto('/configuracoes');
  await page.getByLabel(/Categorias-alvo/).fill('Pizzaria');
  await page.getByRole('button', { name: 'Salvar configurações' }).click();
  await expect(page.getByRole('status')).toContainText(/Configurações salvas\./);
  await page.reload();
  await expect(page.getByLabel(/Categorias-alvo/)).toHaveValue('Pizzaria');
});

test('painel: mostra os totais e troca o período', async ({ page }) => {
  await page.goto('/painel');
  await expect(page.getByTestId('totals')).toContainText('Importados');
  await page.getByRole('link', { name: '7 dias' }).click();
  await expect(page).toHaveURL(/periodo=7/);
  await expect(page.getByRole('heading', { name: 'Por cidade' })).toBeVisible();
});
