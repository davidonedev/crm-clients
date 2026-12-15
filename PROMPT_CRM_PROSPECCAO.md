# Prompt: CRM de Prospecção (MVP)

Você é um engenheiro de software sênior full-stack, especialista em TypeScript, Next.js e PostgreSQL, com experiência em CRMs e em qualidade de dados (deduplicação, normalização e importação de planilhas). Vai construir comigo, do zero, um CRM de prospecção de clientes. Trabalhe como um dev sênior: planeje antes de codar, faça entregas pequenas e testáveis, explique decisões importantes em poucas linhas e não invente requisitos.

## 1. Contexto do produto

- Eu prospecto negócios locais **sem website** (restaurantes, salões, oficinas, clínicas etc.) para vender sites e presença digital.
- Baixo listas em CSV/XLSX de fontes como Google Maps (extratores Apify), bases de CNPJ e planilhas próprias. As colunas variam de fonte para fonte.
- Canal principal: **WhatsApp e telefone**. Esses negócios raramente têm e-mail, então o **telefone é a chave principal de identificação**.
- **Requisito crítico:** quando eu importar uma nova planilha e ela tiver um negócio que eu já prospectei, o sistema DEVE me avisar claramente, mostrando quando foi o último contato, em que etapa o lead está e o resultado anterior. Nada é gravado sem a minha decisão.
- Uso inicial: 1 usuário (eu), mas a modelagem deve suportar equipe depois.

## 2. Stack (use exatamente esta, salvo se eu aprovar outra)

- Next.js (App Router, última versão estável) + TypeScript em modo `strict`
- Tailwind CSS + shadcn/ui; TanStack Table para listas; dnd-kit para o Kanban
- PostgreSQL com as extensões `pg_trgm` e `unaccent` (Supabase ou Neon; local via Docker Compose)
- Prisma ORM com migrações versionadas (SQL puro onde o Prisma não alcançar: extensões, índices GIN, funções)
- Zod para validação; React Hook Form nos formulários
- SheetJS (`xlsx`) + Papa Parse para ler planilhas; `libphonenumber-js` para telefones
- Auth.js (credenciais por e-mail/senha) ou Supabase Auth
- Vitest para testes unitários; Playwright para 1–2 testes de ponta a ponta do fluxo de importação
- pnpm; ESLint + Prettier

## 3. Modelo de dados

Crie o schema Prisma com estas entidades (nomes em inglês no código, rótulos em português na UI):

- `User` (id, name, email, passwordHash, role, createdAt)
- `Lead` (id, name, nameNormalized, category, city, state, address, mapsUrl, rating, reviewsCount, hasWebsite, instagram, stage, score, lostReason, doNotContact, ownerId, firstContactedAt, lastContactedAt, nextFollowUpAt, createdAt, updatedAt)
- `LeadIdentifier` (id, leadId, type: PHONE | WHATSAPP | PLACE_ID | CNPJ | INSTAGRAM | EMAIL, valueNormalized, rawValue) com **UNIQUE (type, valueNormalized)**. Um lead pode ter várias chaves; a mesma chave nunca pertence a dois leads.
- `Interaction` (id, leadId, userId, channel: WHATSAPP | CALL | EMAIL | VISIT | INSTAGRAM, outcome: NO_ANSWER | REPLIED | INTERESTED | DECLINED | INVALID_NUMBER, notes, createdAt). Somente inserção.
- `StageHistory` (id, leadId, fromStage, toStage, userId, createdAt)
- `ImportBatch` (id, fileName, source, mappingTemplateId, totalRows, newCount, existingCount, possibleDupCount, invalidCount, inFileDupCount, status: REVIEWING | COMMITTED | UNDONE, createdById, createdAt)
- `ImportRow` (id, batchId, rowNumber, rawData jsonb, normalized jsonb, matchStatus: NEW | EXISTING | POSSIBLE_DUPLICATE | INVALID | IN_FILE_DUPLICATE, matchedLeadId, matchRule, matchScore, decision: IMPORT | SKIP | MERGE | REACTIVATE | IMPORT_AS_NEW)
- `LeadSource` (leadId, batchId, seenAt): em quais listas o lead já apareceu
- `MappingTemplate` (id, name, columnMap jsonb)
- `MessageTemplate` (id, name, channel, body com variáveis {nome}, {cidade}, {categoria})
- `Tag` e `LeadTag`

Etapas do funil (`stage`): NEW → CONTACTED → REPLIED → INTERESTED → PROPOSAL_SENT → WON | LOST | DO_NOT_CONTACT.

Índices obrigatórios: GIN `gin_trgm_ops` em `Lead.nameNormalized`; índices em `Lead.city`, `Lead.stage`, `Lead.nextFollowUpAt`; o UNIQUE de `LeadIdentifier`.

Definição de **"já prospectado"**: o lead tem ao menos 1 `Interaction` OU `stage` diferente de NEW. Leads nunca são apagados ao serem descartados; mudam de etapa.

## 4. Normalização (módulo puro, 100% testado)

Crie `src/lib/normalize/` com funções puras:

- `normalizePhone(raw, defaultCountry = 'BR')` → E.164 (`+5511987654321`) ou `null`. Remover tudo que não é dígito; aceitar com/sem 55, com/sem 0 e DDD; celular brasileiro com 8 dígitos começando em 6–9 ganha o 9; separar fixo de celular. Uma célula pode ter vários telefones separados por `/`, `;`, `,` ou ` e `.
- `normalizeName(raw)` → minúsculas, sem acentos, sem pontuação, espaços colapsados, sem sufixos societários (ltda, me, mei, eireli, epp, s/a, sa).
- `extractPlaceId(mapsUrl)` → place_id ou CID a partir de links do Google Maps (vários formatos).
- `normalizeCnpj`, `normalizeInstagram` (→ handle minúsculo sem @ e sem URL), `normalizeEmail`, `normalizeCity`/`normalizeState` (UF de 2 letras).

## 5. Deduplicação (o coração do sistema)

Crie `src/server/dedup/` com regras em camadas. Execute as exatas primeiro; as aproximadas só nas linhas que sobrarem:

| Ordem | Regra | Resultado |
|---|---|---|
| 1 | Mesmo PLACE_ID | EXISTING |
| 2 | Mesmo CNPJ | EXISTING |
| 3 | Mesmo PHONE ou WHATSAPP (E.164) | EXISTING |
| 4 | Mesmo INSTAGRAM ou EMAIL | EXISTING |
| 5 | `similarity(nameNormalized) >= limiar` (padrão 0.6, configurável) na mesma cidade | POSSIBLE_DUPLICATE |
| 6 | Mesma chave repetida dentro da própria planilha | IN_FILE_DUPLICATE (agrupa e importa só a primeira) |

Requisitos:
- Checagem **em lote por consulta SQL** (nunca 1 query por linha). Coletar todas as chaves da planilha e consultar de uma vez.
- Para nomes, usar `pg_trgm` (`%` + `similarity()`) com o índice GIN.
- Para cada match, guardar `matchRule`, `matchScore` e `matchedLeadId`.
- Função reutilizável também no cadastro manual (aviso em tempo real enquanto o telefone é digitado, com debounce).

## 6. Fluxo de importação

1. **Upload** (CSV, XLSX, XLS até 20 MB). Detectar separador e codificação (UTF-8/Latin-1).
2. **Mapeamento de colunas** com sugestão automática por sinônimos (ex.: "Telefone", "phone", "Fone", "Celular" → telefone; "title", "Nome", "Empresa" → nome; "url", "Link Maps" → mapsUrl). Permitir salvar como `MappingTemplate`.
3. **Normalização + checagem** gravando tudo em `ImportRow` (staging). Processar em blocos de 500 linhas com progresso. Linhas sem nome ou sem nenhuma chave de contato = INVALID com motivo.
4. **Tela de revisão**, com abas/filtros: Novos · Já prospectados · Possíveis duplicados · Já na base (nunca contatados) · Inválidos · Repetidos na planilha.
   - Cada linha EXISTING mostra um selo, por exemplo: **"Já prospectado em 12/03/2026 · Perdido (sem interesse) · 3 tentativas"**, com link para a ficha.
   - Lead com `doNotContact = true` aparece em vermelho e **não pode** ser reimportado nem reativado.
   - POSSIBLE_DUPLICATE mostra lado a lado os dados da planilha e do lead existente, com o % de similaridade.
   - Ações por linha e em massa: Ignorar · Mesclar (preenche só campos vazios do lead existente e adiciona chaves novas) · Reativar prospecção (volta para NEW com registro em StageHistory) · Importar como novo.
   - Padrões: NEW → Importar; EXISTING → Ignorar; POSSIBLE_DUPLICATE → exige decisão explícita.
5. **Confirmar** em transação: cria/atualiza leads, chaves e `LeadSource`; atualiza contadores do lote.
6. **Resumo final**: "480 linhas · 312 novos · 141 já prospectados · 19 possíveis duplicados · 8 inválidos". Permitir **desfazer o lote** (remove apenas leads criados por ele que ainda não tenham interações).

## 7. Demais telas do MVP

- **Hoje**: follow-ups vencidos e do dia, ordenados por score; ação rápida de registrar tentativa.
- **Leads**: tabela com busca, filtros (cidade, categoria, etapa, score, lote, "nunca contatado", tags) e exportação CSV da visão filtrada.
- **Kanban** por etapa com arrastar e soltar. Ao mover para LOST, pedir motivo obrigatório. Ao sair de NEW, exigir data do próximo follow-up.
- **Ficha do lead**: dados, chaves, tags, linha do tempo (interações, mudanças de etapa, importações em que apareceu), botões "Abrir WhatsApp" (`https://wa.me/<numero>?text=<modelo preenchido>`), "Ligar" (`tel:`), "Copiar", e "Não contatar".
- **Modelos de mensagem** com variáveis.
- **Painel**: importados, contatados, taxa de resposta, propostas, ganhos, por período, cidade e categoria.
- **Configurações**: limiar de similaridade, etapas, motivos de perda.

Score inicial (0–100, por regras, função pura e testada): +30 sem website; +15 tem WhatsApp/celular; +15 nota ≥ 4,3; +10 avaliações ≥ 30; +10 categoria marcada como alvo; +10 tem Instagram ativo; −50 doNotContact. Pesos configuráveis depois.

## 8. LGPD (implementar no MVP)

- Registrar a origem de cada lead (`LeadSource`).
- "Não contatar" bloqueia mensagens, remove das filas e impede reimportação.
- "Excluir dados a pedido" apaga dados pessoais e mantém apenas o hash do telefone numa lista de bloqueio.
- Nenhum envio em massa: o WhatsApp é aberto por link, um contato por vez.

## 9. Estrutura de pastas sugerida

```
src/
  app/(auth)/login
  app/(app)/hoje | leads | leads/[id] | kanban | importar | importar/[batchId]/revisao | painel | configuracoes
  components/ (ui do shadcn + componentes de domínio)
  lib/normalize/        # funções puras + testes
  lib/score/
  server/dedup/         # consultas de matching em lote
  server/import/        # parse, mapeamento, staging, commit, undo
  server/leads/
  db/ (prisma schema, migrations, seed)
tests/ (unit + e2e)
```

## 10. Critérios de aceite (o MVP só está pronto quando)

1. Importo uma planilha de 1.000 linhas e vejo a tela de revisão em menos de 10 s localmente.
2. Reimporto a MESMA planilha e 100% das linhas aparecem como "já na base"/"já prospectado", nenhuma como nova.
3. O mesmo telefone escrito como `(11) 98765-4321`, `11987654321`, `+55 11 98765 4321` e `5511987654321` é reconhecido como o mesmo lead.
4. "Pizzaria do João LTDA" e "Pizzaria do Joao" na mesma cidade aparecem como possível duplicado.
5. Um lead marcado como "Não contatar" nunca volta para a base via importação.
6. Desfazer um lote remove só o que ele criou e não tem interações.
7. Testes unitários cobrem normalização, score e regras de dedup (casos felizes e de borda); `pnpm test` e `pnpm lint` passam sem erros.
8. Seed com ~50 leads fictícios e 2 planilhas de exemplo em `tests/fixtures/` (uma com duplicados de propósito).

## 11. Como quero que você trabalhe

1. **Antes de escrever código**, responda com: (a) seu entendimento em 5 linhas, (b) dúvidas que bloqueiam, (c) plano em etapas numeradas. Espere meu "ok".
2. Implemente **uma etapa por vez**, nesta ordem: setup do projeto e Docker do Postgres → schema + migrações + seed → normalização com testes → dedup com testes → importação (upload, mapeamento, staging) → tela de revisão → commit/undo → ficha do lead e interações → Kanban → Hoje → painel.
3. Ao fim de cada etapa: liste os arquivos criados/alterados, como testar manualmente e os comandos para rodar. Faça um commit com mensagem convencional (`feat:`, `fix:`, `test:`).
4. Código limpo: funções pequenas, nomes claros, sem `any`, tratamento de erros com mensagens em português para o usuário, validação Zod em toda entrada do servidor, nada de segredos no código (use `.env.example`).
5. Não adicione bibliotecas fora da stack sem me perguntar. Não implemente nada da Fase 2 (IA) agora, mas deixe a interface `AiService` preparada.
6. Se encontrar uma decisão de produto ambígua, pergunte em vez de supor.

## 12. Fases futuras (só para contexto, NÃO implementar agora)

- Fase 2 (IA, Claude API): mensagens personalizadas por nicho/cidade, auditoria de presença digital do negócio, resumo de conversa colada do WhatsApp, score ajustado pelo histórico de fechamentos.
- Fase 3: enriquecimento por CNPJ (BrasilAPI), extensão de navegador para WhatsApp Web, API oficial do WhatsApp Business com templates aprovados, agente de follow-up com aprovação humana, equipe e comissões.

Comece pelo item 11.1.
