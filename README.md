# CRM Clients

CRM de prospecção de negócios locais (WhatsApp e telefone) com importação de planilhas e deduplicação.
O plano completo está em [PROMPT_CRM_PROSPECCAO.md](PROMPT_CRM_PROSPECCAO.md).

## Requisitos

- Node 22+, pnpm, Docker

## Começando

```bash
cp .env.example .env
pnpm install
pnpm db:up      # sobe o Postgres local
pnpm dev        # http://localhost:3000
```

## Scripts

| Comando           | O que faz                        |
| ----------------- | -------------------------------- |
| `pnpm dev`        | Servidor de desenvolvimento      |
| `pnpm lint`       | ESLint                           |
| `pnpm format`     | Prettier (escreve)               |
| `pnpm typecheck`  | TypeScript estrito               |
| `pnpm test`       | Testes unitários (Vitest)        |
| `pnpm db:up/down` | Liga/desliga o Postgres (Docker) |

## Fluxo de trabalho

Uma branch por etapa (`feat/...`), commits convencionais (`feat:`, `fix:`, `test:`, `chore:`, `docs:`) e um PR por etapa.
