import type { FastifyReply, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import { makeAuthenticateUserUseCase } from "../../../../modules/users/use-cases/factories/make-authenticate-use-case.js";

export async function authenticateController(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { email, password } = request.body as any;

  const authenticateUseCase = makeAuthenticateUserUseCase();

  const { user } = await authenticateUseCase.execute({
    email,
    password_plain: password,
  });

  // Conceito: cada token carrega `type` (#3). O access (10 min) abre rotas
  // protegidas; o refresh (7 dias) só serve para renovar. O `jti` do refresh
  // é o identificador do token: na Fase 1 (parte 2) ele será guardado no
  // banco como hash, para permitir rotação e detecção de reuso (#14).
  const token = await reply.jwtSign(
    { role: user.role, type: "access" },
    { sign: { sub: user.id, expiresIn: "10m" } }
  );

  const refreshToken = await reply.jwtSign(
    { type: "refresh", jti: randomUUID() },
    { sign: { sub: user.id, expiresIn: "7d" } }
  );

  return reply
    .setCookie("refreshToken", refreshToken, {
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: true,
    })
    .status(200)
    .send({ token });
}
