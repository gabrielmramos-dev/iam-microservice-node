# Spec: MVP — retrabalho do iam-microservice-node

Spec leve. Origem: [`docs/revisao-2026-12.md`](../../docs/revisao-2026-12.md) (os números #N são os achados de lá). Decisões em [`docs/decisoes.md`](../../docs/decisoes.md).

## Problema

O serviço funciona no caminho feliz, mas a revisão de 2026-12 confirmou rodando que:
- o refresh token (7 dias) é aceito no lugar do access token (10 min), pelo header e até só pelo cookie;
- o `role` some depois do primeiro refresh, e um refresh token roubado segue válido mesmo depois de usado;
- todo erro de validação responde `500`;
- RBAC, testes e camadas estão só esboçados.

Para um projeto de portfólio de IAM, essas falhas são justamente o que um revisor procura.

**Sucesso:** os 18 achados resolvidos, cada um com um teste automatizado que falhava antes da correção e passa depois, e o CI verde na `main`.

## Critérios de aceite

Cada fase vira uma ou mais specs/issues próprias (`/fluxo:spec`), com PRs separados. A ordem das fases é obrigatória; dentro de uma fase, a ordem é sugestão.

### Fase 1: tokens e RBAC

1. Existe CI no GitHub Actions que roda `npx tsc --noEmit` e os testes (unitários e E2E) contra um Postgres de serviço, em todo PR para a `main`.
2. Todo token carrega a claim `type` (`"access"` ou `"refresh"`). Rotas protegidas recusam com `401` um token cujo `type` não seja `access` (#3).
3. Rotas protegidas leem o token **só** do header `Authorization`. `GET /me` só com o cookie `refreshToken` responde `401` (#2).
4. `PATCH /token/refresh` aceita só `type: "refresh"`, vindo do cookie, e busca o usuário no banco pelo `sub`. Se o usuário não existe, responde `401` (#13). O access token novo carrega o `role` atual do banco (#12).
5. Refresh tokens são guardados no banco como hash, com data de expiração e estado (ativo/revogado). Cada refresh revoga o token usado e emite outro (#14).
6. Usar um refresh token já revogado responde `401` e revoga todos os refresh tokens daquele login (detecção de reuso) (#14).
7. Existe rota de logout que revoga o refresh token atual e limpa o cookie (#14).
8. Papel insuficiente responde `403`, com erro próprio (não `UnauthorizedError`) (#15).
9. Existe ao menos uma rota que exige `ADMIN` usando `verifyUserRole`, e um jeito de criar o primeiro `ADMIN` sem HTTP (seed ou comando) (#16).

### Fase 2: hardening

10. Erros de validação do body respondem `400` com os detalhes do campo (#17).
11. Cadastro com e-mail que viola o unique no banco responde `409`, inclusive em requests simultâneos; o erro `P2002` é traduzido no repositório (#8).
12. Login com e-mail inexistente roda o `bcrypt` contra um hash falso; os tempos dos dois caminhos de `401` ficam equivalentes (#11).
13. `/sessions` tem rate limit por IP; ao estourar, responde `429`.
14. E-mails são normalizados (trim + minúsculas) no cadastro e no login.
15. Nenhum segredo no código nem no `docker-compose.yml`. O `secret` de cookie sem uso é removido (#1). `DATABASE_URL` é validada em `src/env/index.ts` e usada a partir de `env` (#4).
16. `docker compose up` sobe `database` e `api` funcionando, com migrações aplicadas.
17. `npm audit` não reporta vulnerabilidades críticas nem altas em dependências de produção (#18).
18. `package.json` com licença MIT, descrição, autor e `main` corretos.

### Fase 3: testes e arquitetura

19. Controllers tipam o body com os tipos gerados pelos schemas; nenhum `as any` em `src/` (#5).
20. Toda resposta com usuário escolhe os campos explicitamente (#6). `GET /me` devolve `role`, e o schema de resposta o declara (#7).
21. Use cases definem os próprios DTOs de entrada e saída e não importam de `src/infra/` (#9) nem de `@prisma/client` (#10). Regras de negócio, como o tamanho mínimo de senha, valem também fora do HTTP.
22. O E2E roda num banco/schema isolado, limpo entre execuções, e `npm test` não roda o E2E contra o banco de desenvolvimento.
23. Há testes de: fluxo de refresh (rotação, reuso, logout), RBAC (`403`), error handler (`400`, `409`, `500`) e `get-user-profile`.

## Fora do escopo

- Deploy ou demo online.
- Chaves assimétricas (RS256/JWKS).
- Conformidade LGPD (dados são fictícios).
- Login social, OAuth/SSO, MFA.
- Recuperação de senha por e-mail.

## Riscos

- **Fase 1 é grande.** Os itens 5–7 (rotação com detecção de reuso) mudam o modelo de dados; convém virar uma spec própria.
- **A Fase 3 mexe em todas as camadas** e pode conflitar com trabalho aberto. Só começa com as fases 1 e 2 entregues.
- **O #17 fica aberto até a Fase 2.** Se incomodar antes, ele pode ir sozinho por `/fluxo:corrigir`.
- **Atualizar dependências (#18)** pode trazer breaking changes (Prisma, Fastify); fazer depois de existir CI.
