# IAM Microservice

A study project: a small authentication service built with **Fastify, TypeScript, Prisma and PostgreSQL**, organized in a Clean-Architecture-inspired layout (routes → controllers → use cases → repositories).

> **Status:** prototype / learning project. It covers registration, login, a protected profile route and an access/refresh token flow. It is **not production-ready** — see [Known limitations](#known-limitations) for what is missing or incomplete.
>
> **December 2026:** the project is being reworked in three phases (tokens & RBAC → hardening → tests & architecture). The code review behind it is in [`docs/revisao-2026-12.md`](docs/revisao-2026-12.md) and the plan in [`specs/mvp/mvp.spec.md`](specs/mvp/mvp.spec.md) (both in Portuguese).

I wrote about building it (in Portuguese) on my blog: [O que aprendi construindo um Microsserviço IAM do zero](https://gabrielmramos.dev/blog/construindo-microservico-iam-do-zero/).

---

## Endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| `POST` | `/users` | – | Register a user (`name` ≥ 3 chars, valid `email`, `password` ≥ 6 chars). Returns `201`, or `409` if the email already exists. |
| `POST` | `/sessions` | – | Log in with `email` + `password`. Returns `{ "token": "<access token>" }` and sets the `refreshToken` cookie. `401` on invalid credentials. |
| `GET` | `/me` | Bearer token | Returns `{ "user": { "id", "name", "email" } }`. The `role` is not returned (the response schema drops it). |
| `PATCH` | `/token/refresh` | `refreshToken` cookie | Rotates the refresh token: revokes the used one and issues a new pair. The new access token carries the user's current `role` from the database. `401` if the cookie is missing, invalid, of the wrong type, expired, unknown, or already revoked (reuse also revokes all refresh tokens of that login). |
| `POST` | `/token/logout` | `refreshToken` cookie (optional) | Revokes the current refresh token and clears the cookie. Always `200`. |
| `GET` | `/admin/users` | Bearer token, `ADMIN` role | Lists all users. `401` without a valid access token, `403` for a `MEMBER`. |
| `GET` | `/docs` | – | Swagger UI (OpenAPI generated from the Zod schemas). |

Domain errors (`AppError` subclasses) map to their own status codes; anything else returns `500`. **Request validation errors currently return `500` too**, not `400`: the error handler checks for `ZodError`, but `fastify-type-provider-zod` reports validation failures as a Fastify validation error. Fixing this is planned for phase 2.

---

## How the auth flow works

```mermaid
graph TD
    A[Client] -- "email + password" --> B[POST /sessions]
    B -- "bcrypt compare" --> C{Valid?}
    C -- "No" --> C1[401 Invalid credentials]
    C -- "Yes" --> D["Access token (JWT, 10 min, carries role)"]
    C -- "Yes" --> E["Refresh token (JWT, 7 days)"]
    D -- "JSON { token }" --> A
    E -- "httpOnly cookie" --> A

    A -- "Access token expired" --> F[PATCH /token/refresh]
    F -- "Verify cookie signature and expiry" --> G{Valid?}
    G -- "No" --> G1[401 Invalid refresh token]
    G -- "Yes" --> H["New access token + new refresh cookie"]
    H --> A
```

- Both tokens are signed JWTs (`@fastify/jwt`, HS256 with `JWT_SECRET`) and
  carry a `type` claim: `"access"` (10 min) or `"refresh"` (7 days).
  Protected routes only accept `type: "access"` from the `Authorization`
  header; a refresh token is rejected there with `401`.
- The refresh token is sent as a cookie with `httpOnly`, `secure` and `sameSite` (strict).
- Refresh tokens are stored in the database as the SHA-256 hash of their
  `jti`, with expiry and state (active/revoked). Each refresh revokes the
  used token and issues another; reusing a revoked token revokes all refresh
  tokens of that login (reuse detection). `POST /token/logout` revokes the
  current refresh token and clears the cookie.

---

## Tech stack

- **Runtime / language:** Node.js (ESM), TypeScript
- **HTTP:** Fastify 5 with `fastify-type-provider-zod`
- **Validation:** Zod 4
- **Auth:** `@fastify/jwt`, `@fastify/cookie`, `bcrypt` (cost factor 10)
- **Database:** PostgreSQL via Prisma 7 (`@prisma/adapter-pg`)
- **API docs:** `@fastify/swagger` + `@fastify/swagger-ui`
- **Tests:** Vitest, Supertest
- **Dev tooling:** `tsx`

---

## Project structure

```
src/
├── core/errors/                 # AppError + domain errors (with HTTP status codes)
├── env/                         # environment validation (Zod)
├── infra/
│   ├── database/prisma.ts       # Prisma client
│   └── http/
│       ├── app.ts / server.ts   # Fastify setup, plugins, error handler
│       ├── routes/              # route registration
│       ├── controllers/users/   # HTTP <-> use case glue
│       ├── middlewares/         # verifyJWT, verifyUserRole
│       └── schemas/             # Zod schemas (validation + OpenAPI)
└── modules/users/
    ├── use-cases/               # create-user, authenticate-user, get-user-profile (+ factories)
    ├── repositories/            # IUsersRepository + in-memory implementation (for tests)
    └── prisma/                  # Prisma implementation of the repository
prisma/                          # schema.prisma + migrations (users and refresh_tokens tables, Role enum)
```

### How far the Clean Architecture goes

What holds:

- Use cases depend on an `IUsersRepository` interface, not on Prisma directly, and are built by factories.
- There is an in-memory repository, so use cases are unit-tested without a database.
- Routes, controllers and use cases are separate layers.

What does not (yet):

- The repository interface and the DTOs import types from `@prisma/client`.
- `create-user.use-case.ts` imports a type from the HTTP schema file (`infra/http/schemas`).
- There are no domain entities; use cases work with Prisma's `User` type.
- Controllers read the body with `request.body as any`.

---

## What is implemented

- User registration with email uniqueness check and bcrypt password hashing.
- Login with access token (10 min) and refresh token cookie (7 days), both
  carrying a `type` claim.
- Protected `GET /me` route (`verifyJWT`), which only reads the
  `Authorization` header and only accepts access tokens.
- Refresh route that rotates the refresh token (revokes the used one, issues
  another) with reuse detection, and a logout route that revokes the current
  refresh token.
- `Role` enum (`ADMIN` / `MEMBER`, default `MEMBER`) stored in the database and included in the access token; `verifyUserRole` protects `GET /admin/users` and answers `403` (`ForbiddenError`) when the role is insufficient. The first `ADMIN` is created with `npm run seed:admin -- <email> <nome> <senha>` (no HTTP route creates admins).
- CI in GitHub Actions (`.github/workflows/ci.yml`): on every PR to `main` it runs `npx tsc --noEmit` and the tests (unit + E2E) against a Postgres service container.
- Request validation with Zod and centralized error handling.
- Swagger UI generated from the schemas.
- Tests: 4 use-case spec files (create user, authenticate, rotate, logout) with in-memory repositories, and 3 E2E specs (profile happy path; tokens & RBAC; rotation & logout).

---

## Known limitations

**Security**

- **Refresh tokens rotate since phase 1 (part 2).** Each refresh revokes the used token and issues another; reusing a revoked token revokes all refresh tokens of that login. There is a logout route. The access token (10 min) is still not revocable before expiry.
- **Token types are separated since phase 1 (part 1).** Access and refresh tokens carry a `type` claim; protected routes reject refresh tokens with `401` and only read the `Authorization` header.
- **The role survives refresh since phase 1 (part 1).** The refresh looks the user up in the database and the new access token carries the current `role`; a refresh for a deleted user answers `401`.
- **RBAC is real since phase 1 (part 1).** `verifyUserRole` protects `GET /admin/users` and answers `403` when the role is insufficient; the first `ADMIN` is created with the seed script.
- **Concurrent registrations return `500`.** Two simultaneous `POST /users` with the same email both pass the "already exists" check; the database's unique constraint rejects the second one, but the Prisma error (`P2002`) is not translated, so the client gets `500` instead of `409`. No duplicate is stored.
- **Vulnerable dependencies.** `npm ci` reports 41 known vulnerabilities (3 critical) in the locked dependency tree.
- **Hardcoded secrets.** `src/infra/http/app.ts` contains a hardcoded cookie secret, and `docker-compose.yml` contains a hardcoded `JWT_SECRET` and database credentials. Use environment variables and rotate anything that was committed.
- **No rate limiting** or brute-force protection on `/sessions`.
- **Basic password and email handling.** Minimum password length is 6; emails are not normalized (case-sensitive uniqueness); login for an unknown email returns before running bcrypt, so response timing can reveal whether an email exists.
- **Symmetric signing key.** Any service that needs to verify these tokens must share `JWT_SECRET`.

**Tests**

- Test coverage has grown since phase 1: 4 use-case spec files and 3 E2E specs cover the profile happy path, tokens & RBAC, and refresh rotation & logout. Still missing: dedicated tests for error responses (`400`/`409`/`500`) and for `get-user-profile` beyond the happy path.
- Several unit assertions only check `toBeInstanceOf(Error)`, and `create-user.spec.ts` contains a duplicated test.
- The E2E spec uses the real database configured in `.env` / `.env.test`, with no cleanup between runs. `npm test` also runs it (the Vitest pattern includes `*.e2e-spec.ts`), so point `.env` at a throwaway database.

**Project setup**

- **The `api` service in `docker-compose.yml` does not work as is:** its `DATABASE_URL` credentials (`docker:docker`) do not match the database service (`postgres` / `password123`), and the container runs `npm run dev`, which expects a `.env` file that is not in the repository. Use Docker only for the database for now (see below).
- The `Dockerfile` runs the dev server (`tsx watch`) and does not run migrations; there is no production build or `start` script.
- `package.json` metadata is incomplete (`license` says ISC while the `LICENSE` file is MIT, empty description/author, wrong `main`).
- The database has two tables: `users` and `refresh_tokens` (hash, expiry, revocation state). No audit tables yet.

---

## Running locally

### Prerequisites

- Node.js 20.19+ (required by Prisma 7; the Dockerfile uses `node:20`)
- Docker and Docker Compose (for PostgreSQL)

### Setup

```bash
git clone https://github.com/gabrielmramos-dev/iam-microservice-node.git
cd iam-microservice-node
npm install

# Start only the database from docker-compose.yml
docker compose up -d database
```

Create a `.env` file in the project root whose `DATABASE_URL` matches the `database` service in `docker-compose.yml`:

```env
PORT=3333
NODE_ENV=dev
JWT_SECRET="change-me"
DATABASE_URL="postgresql://postgres:password123@localhost:5432/iam_db?schema=public"
```

Then apply the migrations and start the server:

```bash
npx prisma migrate dev
npm run dev
```

The API runs at <http://localhost:3333> and the docs at <http://localhost:3333/docs>.

### Try it

```bash
# register
curl -X POST http://localhost:3333/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com","password":"password123"}'

# log in (-c saves the refresh cookie; the response contains the access token)
curl -i -c cookies.txt -X POST http://localhost:3333/sessions \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'

# profile (replace <token> with the access token from the login response)
curl http://localhost:3333/me -H "Authorization: Bearer <token>"
```

The refresh cookie is set with `secure`, so `curl` over plain `http://localhost` may not send it back; test `/token/refresh` from the Swagger UI or a client that treats localhost as a secure context.

### Tests

```bash
npm test            # Vitest in watch mode: unit specs + the E2E specs (needs a database)
npm run test:ci     # Vitest once, as CI runs it: `vitest run`
npm run test:e2e    # E2E spec only, using .env.test
```

Create the first admin (fictitious data only; the password is passed on the
command line and never stored in the repo):

```bash
npm run seed:admin -- admin@exemplo.com "Admin" senha-forte
```

### Environment variables

| Variable | Default | Notes |
|---|---|---|
| `JWT_SECRET` | – (required) | Signing key for both tokens |
| `DATABASE_URL` | – (required by Prisma) | PostgreSQL connection string |
| `PORT` | `3333` | HTTP port |
| `NODE_ENV` | `dev` | `dev`, `test` or `production` |

---

## Roadmap

The work is split into three phases. Details and acceptance criteria are in [`specs/mvp/mvp.spec.md`](specs/mvp/mvp.spec.md).

1. **Tokens & RBAC:** a GitHub Actions CI (type-check + tests with Postgres) first, so every PR is gated; then separate access/refresh token types, accept only the `Authorization` header on protected routes, look up the user on refresh, store hashed refresh tokens for real rotation with reuse detection, logout, `403` for insufficient role, an admin-only route and a way to seed an `ADMIN`.
2. **Hardening:** validation errors as `400`, unique-constraint errors as `409`, constant-time login, rate limiting, email normalization, secrets out of the code and `docker-compose.yml`, validated `DATABASE_URL`, working `api` compose service, dependency updates, `package.json` metadata.
3. **Tests & architecture:** typed controllers (no `as any`), explicit response fields, use cases free of HTTP and Prisma types, E2E against an isolated database that is cleaned between runs.

---

## License

MIT — see [LICENSE](./LICENSE).
