/**
 * Auxiliar dos testes e2e: o client do Prisma é ESM e o Playwright carrega specs como CJS,
 * então o acesso ao banco passa por este script (rodado com tsx).
 * Uso: tsx tests/e2e/db-cli.ts reset | count-leads
 */
import { prisma } from '@/db/client';
import { createSeedLeads, resetDb } from '../integration/helpers';

async function main(): Promise<void> {
  const command = process.argv[2];
  if (command === 'reset') {
    await resetDb();
    await createSeedLeads();
    await prisma.messageTemplate.create({
      data: {
        name: 'Primeiro contato',
        channel: 'WHATSAPP',
        body: 'Olá, {nome}! Vi que a {categoria} em {cidade} não tem site.',
      },
    });
  } else if (command === 'count-leads') {
    process.stdout.write(String(await prisma.lead.count()));
  } else {
    throw new Error(`Comando desconhecido: ${command}`);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
