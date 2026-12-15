import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { countLeads, resetAndSeed } from './db';

const fixture = (name: string) => path.join(process.cwd(), 'tests', 'fixtures', name);

test.beforeEach(() => {
  resetAndSeed();
});

async function upload(page: Page, file: string) {
  await page.goto('/importar');
  await page.setInputFiles('input[type=file]', fixture(file));
  await page.getByRole('button', { name: 'Enviar e mapear colunas' }).click();
  await expect(page.getByRole('heading', { name: 'Mapear colunas' })).toBeVisible();
  await page.getByRole('button', { name: 'Conferir com a minha base' }).click();
  await expect(page.getByRole('heading', { name: 'Revisão da importação' })).toBeVisible();
}

test('importa uma planilha com duplicados, decide, confirma e desfaz', async ({ page }) => {
  await upload(page, 'lista-com-duplicados.csv');

  // Resumo: 15 linhas, 5 novos, 4 já na base, 1 possível duplicado, 2 inválidos, 3 repetidos.
  const summary = page.getByTestId('summary');
  await expect(summary).toContainText('15 linhas');
  await expect(summary).toContainText('5 novos');
  await expect(summary).toContainText('1 possível duplicado');
  await expect(summary).toContainText('2 inválidos');

  // Sem decidir o possível duplicado, não dá para confirmar.
  await expect(page.getByRole('button', { name: 'Confirmar importação' })).toBeDisabled();

  // Possível duplicado: lado a lado, com a similaridade.
  await page.getByRole('link', { name: /Possíveis duplicados/ }).click();
  await expect(page.getByText(/% parecido/)).toBeVisible();
  await page.getByLabel(/Decisão da linha/).selectOption({ label: 'Importar como novo' });
  await expect(page.getByRole('button', { name: 'Confirmar importação' })).toBeEnabled();

  // Lead "Não contatar" aparece bloqueado na aba dos já prospectados.
  await page.getByRole('link', { name: /Já prospectados/ }).click();
  await expect(page.getByText(/Não contatar · não pode ser reimportado/)).toBeVisible();

  await page.getByRole('button', { name: 'Confirmar importação' }).click();
  await expect(page.getByRole('heading', { name: 'Importação concluída' })).toBeVisible();
  await expect(page.getByTestId('result')).toContainText('6 criados');
  expect(countLeads()).toBe(56);

  // Desfazer remove só o que o lote criou.
  await page.getByRole('button', { name: 'Desfazer lote' }).click();
  await page.getByRole('button', { name: 'Sim, desfazer' }).click();
  await expect(page.getByRole('heading', { name: 'Importação desfeita' })).toBeVisible();
  expect(countLeads()).toBe(50);
});

test('reimportar a mesma planilha: nenhuma linha aparece como nova', async ({ page }) => {
  await upload(page, 'google-maps-novos.csv');
  await expect(page.getByTestId('summary')).toContainText('30 novos');
  await page.getByRole('button', { name: 'Confirmar importação' }).click();
  await expect(page.getByRole('heading', { name: 'Importação concluída' })).toBeVisible();

  await upload(page, 'google-maps-novos.csv');
  const summary = page.getByTestId('summary');
  await expect(summary).toContainText('0 novos');
  await expect(summary).toContainText('30 já na base');
});
