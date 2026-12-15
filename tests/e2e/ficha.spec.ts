import { expect, test } from '@playwright/test';
import { resetAndSeed } from './db';

test.beforeEach(() => {
  resetAndSeed();
});

test('ficha do lead: registrar tentativa, mudar etapa e bloquear', async ({ page }) => {
  await page.goto('/leads?q=pizzaria do joao');
  await page.getByRole('link', { name: 'Pizzaria do João', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pizzaria do João' })).toBeVisible();

  // Link do WhatsApp com a mensagem do modelo preenchida
  await expect(page.getByRole('link', { name: 'Abrir WhatsApp' })).toHaveAttribute(
    'href',
    /wa\.me\/5511.*text=Ol/,
  );

  // Lead novo: o follow-up é obrigatório ao registrar a primeira tentativa
  const date = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  await page
    .getByLabel(/Próximo follow-up/)
    .first()
    .fill(date);
  await page.getByLabel('Observações').fill('Ninguém atendeu');
  await page.getByRole('button', { name: 'Registrar tentativa' }).click();
  await expect(page.getByText('WhatsApp · Sem resposta')).toBeVisible();
  await expect(page.getByText('Etapa: Novo → Contatado')).toBeVisible();

  // Perdido exige motivo
  await page.getByLabel('Nova etapa').selectOption({ label: 'Perdido' });
  await page.getByLabel(/Motivo da perda/).fill('Sem interesse');
  await page.getByRole('button', { name: 'Mudar etapa' }).click();
  await expect(page.getByText('Etapa: Contatado → Perdido')).toBeVisible();

  // Não contatar: bloqueia o contato e some o registro de tentativas
  await page.getByRole('button', { name: 'Não contatar' }).click();
  await page.getByRole('button', { name: 'Sim, bloquear' }).click();
  await expect(page.getByText(/Contato bloqueado/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar tentativa' })).toHaveCount(0);
});
