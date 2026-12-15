# CRM Clients

CRM de prospecção de negócios locais (WhatsApp e telefone) com importação de planilhas e deduplicação.
O plano completo está em [PROMPT_CRM_PROSPECCAO.md](PROMPT_CRM_PROSPECCAO.md).

## Requisitos

- Node 22+, pnpm, Docker. Para o e2e: `pnpm exec playwright install chromium`

## Começando

```bash
cp .env.example .env
pnpm install
pnpm db:up      # sobe o Postgres local (porta 5433)
pnpm db:migrate # aplica as migrações
pnpm db:seed    # 50 leads fictícios, admin@crm.local / admin123
pnpm dev        # http://localhost:3000
```

## Scripts

| Comando                 | O que faz                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `pnpm dev`              | Servidor de desenvolvimento                                                           |
| `pnpm lint`             | ESLint                                                                                |
| `pnpm format`           | Prettier (escreve)                                                                    |
| `pnpm typecheck`        | TypeScript estrito                                                                    |
| `pnpm test`             | Testes unitários (Vitest)                                                             |
| `pnpm test:integration` | Testes contra o Postgres (banco crm_test, criado sozinho)                             |
| `pnpm test:all`         | Unitários + integração                                                                |
| `pnpm test:e2e`         | Fluxo de importação no navegador (Playwright; sobe o app numa pasta de build própria) |
| `pnpm db:migrate`       | Aplica migrações Prisma                                                               |
| `pnpm db:seed`          | Popula o banco com dados fictícios                                                    |
| `pnpm fixtures`         | Regenera as planilhas de tests/fixtures                                               |
| `pnpm db:up/down`       | Liga/desliga o Postgres (Docker)                                                      |

## Fluxo de trabalho

Uma branch por etapa (`feat/...`), commits convencionais (`feat:`, `fix:`, `test:`, `chore:`, `docs:`) e um PR por etapa.

## Uso pessoal

O CRM é de uso pessoal e roda localmente, sem login. O modelo `User` continua no banco apenas como dono dos registros (interações, lotes de importação), preservando a opção de equipe no futuro.
