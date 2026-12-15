import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile('.env');
} catch {
  // Sem .env: usa as variáveis já definidas no ambiente (CI, produção).
}

export default defineConfig({
  schema: 'src/db/schema.prisma',
  migrations: {
    path: 'src/db/migrations',
    seed: 'tsx src/db/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
