import { it, expect, describe, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../app.js";
import { prisma } from "../../../database/prisma.js";

// E2E da Fase 1 (tokens e RBAC). Cada teste usa e-mails únicos por execução
// para não colidir com outras execuções contra o mesmo banco.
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

describe("Tokens e RBAC (E2E) — Fase 1", () => {
  beforeAll(async () => {
    await app.ready();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: `-${runId}@test.com` } } });
    await app.close();
  });

  it("#3: GET /me com refresh token como Bearer responde 401", async () => {
    const userEmail = email("refresh-como-bearer");
    await register(userEmail);
    const { cookie } = await login(userEmail);
    const refreshToken = (cookie.split(";")[0] as string).split("=")[1] as string;

    const response = await request(app.server)
      .get("/me")
      .set("Authorization", `Bearer ${refreshToken}`)
      .send();

    expect(response.statusCode).toEqual(401);
  });

  it("#2: GET /me só com o cookie refreshToken responde 401", async () => {
    const userEmail = email("me-so-com-cookie");
    await register(userEmail);
    const { cookie } = await login(userEmail);

    const response = await request(app.server)
      .get("/me")
      .set("Cookie", cookie)
      .send();

    expect(response.statusCode).toEqual(401);
  });

  it("#3: GET /me com access token continua 200", async () => {
    const userEmail = email("me-com-access");
    await register(userEmail);
    const { token } = await login(userEmail);

    const response = await request(app.server)
      .get("/me")
      .set("Authorization", `Bearer ${token}`)
      .send();

    expect(response.statusCode).toEqual(200);
  });

  it("#4: PATCH /token/refresh com access token no cookie responde 401", async () => {
    const userEmail = email("refresh-com-access");
    await register(userEmail);
    const { token } = await login(userEmail);

    const response = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", `refreshToken=${token}`)
      .send();

    expect(response.statusCode).toEqual(401);
  });

  it("#13: refresh de usuário que não existe mais responde 401", async () => {
    const userEmail = email("refresh-usuario-apagado");
    await register(userEmail);
    const { cookie } = await login(userEmail);

    await prisma.user.delete({ where: { email: userEmail } });

    const response = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookie)
      .send();

    expect(response.statusCode).toEqual(401);
  });

  it("#12: refresh devolve access token com o role atual do banco", async () => {
    const userEmail = email("refresh-role-atual");
    await register(userEmail);
    const { cookie } = await login(userEmail);

    // Promove o usuário a ADMIN depois do login: o token novo precisa
    // refletir o role do banco, não o que estava no refresh token.
    await prisma.user.update({
      where: { email: userEmail },
      data: { role: "ADMIN" },
    });

    const refreshResponse = await request(app.server)
      .patch("/token/refresh")
      .set("Cookie", cookie)
      .send();

    expect(refreshResponse.statusCode).toEqual(200);

    const adminResponse = await request(app.server)
      .get("/admin/users")
      .set("Authorization", `Bearer ${refreshResponse.body.token}`)
      .send();

    expect(adminResponse.statusCode).toEqual(200);
  });

  it("#15: MEMBER em GET /admin/users responde 403", async () => {
    const userEmail = email("admin-como-member");
    await register(userEmail);
    const { token } = await login(userEmail);

    const response = await request(app.server)
      .get("/admin/users")
      .set("Authorization", `Bearer ${token}`)
      .send();

    expect(response.statusCode).toEqual(403);
  });

  it("#9: ADMIN em GET /admin/users responde 200 e lista usuários", async () => {
    const userEmail = email("admin-ok");
    await register(userEmail);
    await prisma.user.update({
      where: { email: userEmail },
      data: { role: "ADMIN" },
    });
    const { token } = await login(userEmail);

    const response = await request(app.server)
      .get("/admin/users")
      .set("Authorization", `Bearer ${token}`)
      .send();

    expect(response.statusCode).toEqual(200);
    expect(Array.isArray(response.body.users)).toBe(true);
    const admin = (response.body.users as Array<{ email: string; role: string }>).find(
      (u) => u.email === userEmail
    );
    expect(admin).toEqual(
      expect.objectContaining({ email: userEmail, role: "ADMIN" })
    );
  });

  it("GET /admin/users sem token responde 401", async () => {
    const response = await request(app.server).get("/admin/users").send();
    expect(response.statusCode).toEqual(401);
  });
});
