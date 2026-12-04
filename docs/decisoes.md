# Decisões do projeto

Registradas no kickoff com `/fluxo:iniciar` (2026-12-01 a 2026-12-03). Para reabrir: `/fluxo:iniciar --revisar`.

---

## 1. Objetivo: portfólio e estudo

- **Contexto:** o projeto ficou parado por meses. O README já o apresentava como protótipo de estudo, com uma lista de limitações de segurança.
- **Decisão:** o projeto é peça de portfólio e de estudo. Sucesso = os 18 achados de [`revisao-2026-12.md`](revisao-2026-12.md) resolvidos, cada um com um teste que falhava antes da correção.
- **Alternativas:** serviço de autenticação real para outros projetos (exige deploy, monitoramento e custo); base para posts do blog.
- **Consequências:** prioridade para correção e clareza, não para escala. Cada achado precisa de evidência (teste) para contar como resolvido.

## 2. Revisão guiada antes do escopo

- **Contexto:** sem lembrar bem do código, não dava para decidir o que melhorar.
- **Decisão:** antes de fechar o escopo, fizemos um tour guiado pelo código (entrada, rotas, use cases, auth) e um script de requests reais para confirmar cada suspeita.
- **Alternativas:** escopo a partir só do roadmap do README; auditoria feita só pelo agente.
- **Consequências:** surgiram 2 achados que o README não listava (#17, validação respondendo 500; #18, dependências vulneráveis), e duas afirmações do README estavam erradas (erros de validação viram 500, não 400; `/me` não devolve `role`).

## 3. Escopo do MVP em 3 fases

- **Contexto:** você quis resolver tudo, mas uma mudança única seria grande demais para revisar e aprender.
- **Decisão:** três fases, cada uma com spec e PRs próprios, nesta ordem:
  1. **Tokens e RBAC:** #2, #3, #12, #13, #14, #15, #16.
  2. **Hardening:** #1, #4, #8, #11, #17, #18, mais segredos fora do compose e compose da `api` funcionando.
  3. **Testes e arquitetura:** #5, #6, #7, #9, #10, mais E2E com banco isolado e limpo.
- **Alternativas:** só a Fase 1 como MVP; Fase 1 + #17.
- **Consequências:** a Fase 1 concentra os achados de gravidade alta e vai primeiro. A Fase 3 refatora camadas e vai por último, para não conflitar com as outras. O #17 (validação → 500) segue aberto até a Fase 2, a menos que vire `/fluxo:corrigir` antes.
- **Fora do escopo:** deploy/demo online, chaves assimétricas (RS256), conformidade LGPD, login social (OAuth/SSO).

## 4. Stack mantida

- **Contexto:** Fastify 5, TypeScript, Prisma 7, PostgreSQL, Zod 4 e Vitest já funcionam; type-check e os 6 testes passam.
- **Decisão:** manter a stack.
- **Alternativas:** nenhuma considerada a sério.
- **Consequências:** o esforço vai para as correções, não para migração.

## 5. Hospedagem: só local + CI

- **Contexto:** portfólio sem necessidade de URL pública.
- **Decisão:** rodar localmente com Docker Compose (Postgres) e CI no GitHub Actions com Postgres como service container. Custo: R$0.
- **Alternativas:** demo em Render/Fly + Neon (US$0–7/mês, deploy, segredos e risco de abuso).
- **Consequências:** quem avalia o projeto vê o CI verde e o código, não uma API no ar.

## 6. Forma de trabalho

- **Contexto:** projeto de estudo, feito sem pressa.
- **Decisão:** modo aprendizado ligado (estilo `Aprendizado` do plugin fluxo); tracker em GitHub Issues (pelo conector GitHub ou pelo `gh`); entrega por PR com CI; spec leve; explicações didáticas.
- **Alternativas:** modo aprendizado desligado; sem tracker; push direto na `main`; spec completa.
- **Consequências:** cada item é mais lento, mas você decide e escreve as partes centrais (rotação, detecção de reuso, RBAC). As issues e os PRs ficam visíveis no portfólio.

## 7. Dados, prazo e licença

- **Contexto:** o serviço guarda nome, e-mail e hash de senha.
- **Decisão:** só dados fictícios; nunca commitar `.env`, dump ou dado real. Sem prazo fixo: a ordem das fases define a prioridade. Licença MIT, corrigindo o `package.json` (hoje diz ISC).
- **Alternativas:** tratar como produção (LGPD, retenção); prazo de 4 ou 8 semanas; Apache-2.0.
- **Consequências:** LGPD fica fora do escopo. Os metadados do `package.json` são corrigidos na Fase 2.
