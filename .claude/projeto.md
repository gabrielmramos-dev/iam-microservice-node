# Projeto: iam-microservice-node

<!-- Lido por todas as skills do plugin fluxo. Gerado pelo /fluxo:iniciar; atualize com /fluxo:iniciar --revisar. -->

aprendizado: ligado
tracker: github-issues
entrega: pr
spec: leve

## Comandos
- Build (checagem de tipos): `npx tsc --noEmit`
- Testes: `node --env-file=.env node_modules/vitest/vitest.mjs run` (unitários + E2E; precisa do Postgres no ar)
- Testes E2E: `npm run test:e2e` (usa `.env.test`)
- Banco: `docker compose up -d database` e `npx prisma migrate deploy`
- Rodar local: `npm run dev` → http://localhost:3333 (docs em http://localhost:3333/docs)

## Ambientes
- Local: http://localhost:3333
- Produção: ainda não (fora do escopo; só local + CI)

## Commit
- Mensagem: `<tipo>: <resumo> (#<id do item>)`. O `#<id>` é o número da issue ou o nome da pasta em `specs/`.

## Regras do projeto
- Só dados fictícios. Nunca commitar `.env`, `.env.test`, dump de banco ou dado real.
- Nenhum segredo no código ou no `docker-compose.yml`: tudo vem de variável de ambiente validada em `src/env/index.ts`.
- Toda correção de achado da revisão (`docs/revisao-2026-12.md`) vem com um teste que falhava antes.
- Use cases (`src/modules/`) não importam de `src/infra/` nem de `@prisma/client` (meta da Fase 3; não piorar antes disso).
- Respostas HTTP escolhem os campos explicitamente (allowlist); o schema de resposta é a segunda camada.
- Explicações didáticas: conceito antes do código, com `arquivo:linha`.
