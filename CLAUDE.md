# iam-microservice-node

Serviço de autenticação de estudo/portfólio: Fastify 5 + TypeScript + Prisma 7 + PostgreSQL. Decisões em `docs/decisoes.md`; achados da revisão em `docs/revisao-2026-12.md`; escopo em `specs/mvp/mvp.spec.md`. O fluxo de trabalho usa o plugin `fluxo` (config em `.claude/projeto.md`).

## Comandos

```bash
npm ci
docker compose up -d database          # só o Postgres; o serviço `api` do compose ainda não funciona
npx prisma migrate deploy              # schema do .env (public)
npx tsc --noEmit                       # checagem de tipos (não há build de produção ainda)
node --env-file=.env node_modules/vitest/vitest.mjs run   # testes uma vez (npm test fica em watch)
npm run test:e2e                       # E2E com .env.test
npm run dev                            # http://localhost:3333, docs em /docs
```

`.env` e `.env.test` não são versionados; copie de `.env.example`. O `.env.test` local usa o schema `e2e` (`?schema=e2e`); aplique as migrações nele com `DATABASE_URL=<url do .env.test> npx prisma migrate deploy`.

## Camadas

`routes` → `controllers` (`src/infra/http/`) → `use-cases` → `repositories` (`src/modules/users/`). Erros de negócio estendem `AppError` (`src/core/errors/`) e o `error-handler.ts` traduz para HTTP.

## Regras

- Só dados fictícios; nunca commitar `.env*`, dump ou dado real. Nenhum segredo no código ou no compose.
- Toda correção de achado (#N da revisão) vem com um teste que falhava antes; commit no formato `<tipo>: <resumo> (#<id>)`.
- Use cases não importam de `src/infra/` nem de `@prisma/client` em código novo.
- Respostas escolhem os campos explicitamente; o schema Zod de resposta é a segunda camada (ele descarta campos não declarados em silêncio).
- Entrega por PR com CI; não fazer push direto na `main`.
- Modo aprendizado ligado: explicar o conceito antes do código, com `arquivo:linha`.
