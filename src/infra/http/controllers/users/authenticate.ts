import type { FastifyReply, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import { makeAuthenticateUserUseCase } from "../../../../modules/users/use-cases/factories/make-authenticate-use-case.js";
import { makeStoreRefreshTokenUseCase } from "../../../../modules/users/use-cases/factories/make-store-refresh-token-use-case.js";
import { hashRefreshToken } from "../../../../modules/users/refresh-token-hash.js";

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
  // é o identificador do token: ele é guardado no banco como hash, para
  // permitir rotação e detecção de reuso (#14).
  const token = await reply.jwtSign(
    { role: user.role, type: "access" },
    { sign: { sub: user.id, expiresIn: "10m" } }
  );

  const refreshJti = randomUUID();
  const refreshToken = await reply.jwtSign(
    { type: "refresh", jti: refreshJti },
    { sign: { sub: user.id, expiresIn: "7d" } }
  );

  // Registra o refresh emitido. Se o registro falhar, o login falha junto:
  // um cookie que nunca poderá ser renovado seria pior que um erro 500.
  const storeRefreshTokenUseCase = makeStoreRefreshTokenUseCase();
  await storeRefreshTokenUseCase.execute({
    tokenHash: hashRefreshToken(refreshJti),
    userId: user.id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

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
