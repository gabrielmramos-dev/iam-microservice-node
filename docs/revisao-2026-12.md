# Revisão guiada — iam-microservice-node

Revisão guiada feita em 2026-12-01 e 2026-12-03, antes de qualquer mudança no código. Caminhos relativos à raiz do repo. Os números (#) são usados nas specs e nos commits.

## Como o código está organizado

| Camada | Pasta | Papel (analogia) |
|---|---|---|
| Entrada | `src/infra/http/server.ts`, `app.ts`, `src/env/index.ts` | Liga o app, instala plugins, valida variáveis |
| Rotas | `src/infra/http/routes/` | Recepção: "para onde vai o pedido" |
| Controllers | `src/infra/http/controllers/users/` | Garçom: lê o request, chama o use case, monta a resposta |
| Schemas | `src/infra/http/schemas/users.schema.ts` | Valida entrada e filtra saída (Zod) |
| Use cases | `src/modules/users/use-cases/` | Cozinha: regras de negócio |
| Repositórios | `src/modules/users/repositories/`, `src/modules/users/prisma/` | Despensa: contrato + implementações (Prisma e memória) |
| Erros | `src/core/errors/`, `src/infra/http/error-handler.ts` | Erro de negócio → status HTTP |

## Achados

### Alta gravidade

| # | Achado | Onde | Ideia de correção |
|---|---|---|---|
| 2 | `/me` aceita o refresh token pelo cookie (o plugin usa o cookie quando não há header) | `app.ts:62-71` | Rotas protegidas leem só o header |
| 3 | Access e refresh são indistinguíveis (mesmo segredo, sem `type`) | `controllers/users/authenticate.ts:17-25` | Claim `type: "access" \| "refresh"` conferida nos dois lados |
| 12 | `role` some após o primeiro refresh (refresh do login criado com `{}`) | `authenticate.ts:22-25`, `refresh.ts:12` | Refresh busca o usuário no banco pelo `sub` |
| 14 | Refresh antigo nunca é invalidado; sem logout nem revogação | `prisma/schema.prisma` (só `users`) | Tabela de refresh tokens (hash), rotação com detecção de reuso, logout |

### Média gravidade

| # | Achado | Onde | Ideia de correção |
|---|---|---|---|
| 4 | `DATABASE_URL` não é validada; o `!` esconde o problema | `src/env/index.ts`, `src/infra/database/prisma.ts:6` | Validar no `env` e usar `env.DATABASE_URL` |
| 5 | `req.body as any` desliga o TypeScript | `controllers/users/create-user.ts:8`, `authenticate.ts:8` | `FastifyRequest<{ Body: CreateUserData }>` |
| 6 | `create-user` usa lista de bloqueio (`...rest`); só o schema de resposta impede vazamento | `create-user.ts:17` | Escolher os campos explicitamente |
| 8 | Cadastro simultâneo com mesmo e-mail → `500` em vez de `409` | `prisma-users-repository.ts:6-9` | Traduzir erro `P2002` para `UserAlreadyExistsError` |
| 9 | Use case importa tipo do schema HTTP; regra de senha só existe na API | `create-user.use-case.ts:3` | DTO próprio no use case; regra de senha no domínio |
| 11 | Login revela e-mails cadastrados pelo tempo de resposta (bcrypt só roda se o e-mail existe) | `authenticate-user.use-case.ts:15-24` | `compare` contra hash falso + rate limit |
| 13 | Refresh não confere se o usuário ainda existe | `refresh.ts` | Mesma correção do #12 |
| 15 | Falta de permissão responde 401 em vez de 403 | `core/errors/unauthorized-error.ts` | Erro `ForbiddenError` com 403 |
| 16 | `verifyUserRole` não é usado em nenhuma rota; não há como criar ADMIN | `middlewares/verify-user-role.ts` | Rota admin real + seed/CLI de ADMIN |

### Baixa gravidade

| # | Achado | Onde | Ideia de correção |
|---|---|---|---|
| 1 | `secret` do cookie escrito no código e sem uso | `app.ts:29` | Remover ou mover para `.env` |
| 7 | `/me` monta `role`, mas o schema de resposta o descarta em silêncio | `get-user-profile.ts:18`, `users.schema.ts:69-76` | Alinhar schema e controller; teste E2E do corpo |
| 10 | Interface do repositório e DTOs usam tipos do `@prisma/client` | `users-repository.interface.ts:1` | Tipos de domínio próprios |

### Achados novos ao rodar (2026-12-03)

| # | Achado | Onde | Ideia de correção |
|---|---|---|---|
| 17 | **Alta.** Todo erro de validação responde `500 "Internal server error."` em vez de `400` (o erro chega como `error.validation`, não `ZodError`) | `error-handler.ts:12` | Checar `hasZodFastifySchemaValidationErrors(error)` |
| 18 | `npm ci` reporta 41 vulnerabilidades (3 críticas, 29 altas) | `package-lock.json` | `npm audit` e atualizar dependências |

## Evidência (script de requests reais contra o banco de teste)

- Testes existentes: 6/6 passam (3 de create-user, 2 de authenticate, 1 E2E); o E2E também passa ao rodar de novo.
- Validação inválida → `500` (#17)
- Dois cadastros simultâneos, mesmo e-mail → `[201, 500]` (#8)
- Refresh token do login tem só `sub, iat, exp` — sem `role` nem `type` (#3, #12)
- `/me` devolve `{ id, name, email }` — sem `role` (#7)
- `/me` só com o cookie do refresh → `200` (#2)
- `/me` com o refresh token como Bearer → `200` (#3)
- Access token gerado pelo refresh → `role` ausente (#12)
- Mesmo refresh token usado duas vezes → `200` nas duas (#14)

## Conceitos vistos

- Plugin e hook do Fastify; cookie assinado vs. JWT assinado
- Ordem de busca do token no `@fastify/jwt` (header, depois cookie)
- *Fail fast* nas variáveis de ambiente
- TypeScript (compilação) vs. Zod (execução)
- Allowlist vs. blocklist na resposta; schema de resposta como filtro
- Inversão de dependência; direção das dependências entre camadas
- Condição de corrida; unicidade garantida pelo banco
- Enumeração de usuários e ataque de tempo
- Access vs. refresh token; rotação com detecção de reuso
- 401 (não autenticado) vs. 403 (sem permissão)
