try {
  process.loadEnvFile('.env');
} catch {
  // Sem .env: usa o ambiente.
}

/** Banco separado (crm_test), para os testes nunca tocarem nos dados do seed. */
export function testDatabaseUrl(): string {
  const url = new URL(process.env.DATABASE_URL ?? 'postgresql://crm:crm@localhost:5433/crm');
  url.pathname = '/crm_test';
  return url.toString();
}
