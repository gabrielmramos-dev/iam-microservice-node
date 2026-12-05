import { it, expect, describe, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../app.js";
import { prisma } from "../../../database/prisma.js";

// E2E da Fase 1, parte 2 (rotação com detecção de reuso e logout, #14).
// Cada teste usa e-mails únicos por execução para não colidir com outras
// execuções contra o mesmo banco.
const runId = randomUUID().slice(0, 8);
const email = (name: string) => `${name}-${runId}@test.com`;

async function register(emailAddress: string) {
  const response = await request(app.server).post("/users").send({
    name: "Usuário Teste",
    email: emailAddress,
    password: "123456",
  });
  expect(response.statusCode).toEqual(201);
}

async function login(emailAddress: string) {
  const response = await request(app.server).post("/sessions").send({
    email: emailAddress,
    password: "123456",
  });
  expect(response.statusCode).toEqual(200);
  const setCookie = response.headers["set-cookie"];
  expect(setCookie).toBeDefined();
  const cookie = (setCookie as unknown as string[])[0];
  expect(cookie).toBeDefined();
  return { token: response.body.token as string, cookie: cookie as string };
}

describe("Rotação de refresh token e logout (E2E) — Fase 1, parte 2", () => {
  beforeAll(async () => {
    await app.ready();
  });

  afterAll(async () => {
    await prisma.refreshToken.deleteMany({});
    await prisma.user.deleteMany({
      where: { email: { endsWith: `-${runId}@test.com` } },
    });
    await app.close();
  });

  it("rotação: o refresh antigo deixa de valer depois de usado", async () => {
    const userEmail = email("rotacao-basica");
    await register(userEmail);
    const { cookie: cookie1 } = await login(userEmail);

    const refresh1 = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookie1)
      .send();
    expect(refresh1.statusCode).toEqual(200);
    const setCookie = refresh1.headers["set-cookie"];
    expect(setCookie).toBeDefined();
    const cookie2 = (setCookie as unknown as string[])[0] as string;

    // O cookie novo funciona...
    const refresh2 = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookie2)
      .send();
    expect(refresh2.statusCode).toEqual(200);

    // ...mas o antigo, já revogado, não.
    const reuse = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookie1)
      .send();
    expect(reuse.statusCode).toEqual(401);
  });

  it("reuso: usar um token revogado revoga todos os tokens do login", async () => {
    const userEmail = email("reuso-revoga-tudo");
    await register(userEmail);
    const { cookie: cookieA } = await login(userEmail);
    const { cookie: cookieB } = await login(userEmail);

    // Rotaciona A uma vez (A2 passa a ser o token válido da sessão A).
    const refreshA = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookieA)
      .send();
    expect(refreshA.statusCode).toEqual(200);
    const cookieA2 = (
      refreshA.headers["set-cookie"] as unknown as string[]
    )[0] as string;

    // Reuso do token A original: 401 (detecção de reuso).
    const reuse = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookieA)
      .send();
    expect(reuse.statusCode).toEqual(401);

    // A sessão B, que não tinha nada a ver com o reuso, também morreu:
    // todos os refresh tokens do login foram revogados.
    const refreshB = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookieB)
      .send();
    expect(refreshB.statusCode).toEqual(401);

    // E o token A2, que era válido antes do reuso, também morreu.
    const refreshA2 = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookieA2)
      .send();
    expect(refreshA2.statusCode).toEqual(401);
  });

  it("refresh com jti desconhecido (assinatura válida) responde 401", async () => {
    const userEmail = email("refresh-jti-desconhecido");
    await register(userEmail);
    await login(userEmail);

    // Token com assinatura válida, mas jti que nunca foi registrado no banco.
    const forged = await app.jwt.sign(
      { type: "refresh", jti: randomUUID() },
      { sub: randomUUID(), expiresIn: "7d" }
    );

    const response = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", `refreshToken=${forged}`)
      .send();

    expect(response.statusCode).toEqual(401);
  });

  it("logout revoga o refresh token e limpa o cookie", async () => {
    const userEmail = email("logout-revoga");
    await register(userEmail);
    const { cookie } = await login(userEmail);

    const logout = await request(app.server)
      .post("/token/logout")
      .set("Cookie", cookie)
      .send();
    expect(logout.statusCode).toEqual(200);
    const setCookie = logout.headers["set-cookie"];
    expect(setCookie).toBeDefined();
    expect((setCookie as unknown as string[])[0]).toContain("refreshToken=;");

    const refresh = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookie)
      .send();
    expect(refresh.statusCode).toEqual(401);
  });

  it("logout sem cookie responde 200", async () => {
    const response = await request(app.server).post("/token/logout").send();
    expect(response.statusCode).toEqual(200);
  });
});
