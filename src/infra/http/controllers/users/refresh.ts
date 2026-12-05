import type { FastifyReply, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import { InvalidRefreshTokenError } from "../../../../core/errors/invalid-refresh-token-error.js";
import { makeRotateRefreshTokenUseCase } from "../../../../modules/users/use-cases/factories/make-rotate-refresh-token-use-case.js";
import { hashRefreshToken } from "../../../../modules/users/refresh-token-hash.js";

export async function refreshController(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    // 1. O refresh token vem só do cookie. Ele é verificado manualmente com
    // `jwt.verify`: o plugin de JWT não está mais configurado para ler
    // cookie (ver `src/infra/http/app.ts`), então `jwtVerify()` não o
    // encontraria — e é justamente isso que impede o cookie de abrir rotas
    // protegidas (#2).
    const refreshTokenCookie = request.cookies.refreshToken;
    if (!refreshTokenCookie) {
      throw new InvalidRefreshTokenError();
    }

    const decoded = request.server.jwt.verify(refreshTokenCookie) as {
      sub: string;
      type?: string;
      jti?: string;
    };

    // 2. Só token com `type: "refresh"` renova. Um access token no cookie
    // responde 401 (#3).
    if (decoded.type !== "refresh" || !decoded.jti) {
      throw new InvalidRefreshTokenError();
    }

    // 3. Rotação (#14): o token usado é revogado e outro é registrado. Se o
    // token já estava revogado, é reuso — todos os tokens do login morrem.
    // O role do access token novo vem do banco (#12); se o usuário foi
    // apagado, o refresh morre com 401 (#13).
    const newJti = randomUUID();
    const rotateRefreshTokenUseCase = makeRotateRefreshTokenUseCase();
    const { user } = await rotateRefreshTokenUseCase.execute({
      tokenHash: hashRefreshToken(decoded.jti),
      newTokenHash: hashRefreshToken(newJti),
      newExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    // 4. Gera um novo Access Token (10 min) com o role atual do banco.
    const token = await reply.jwtSign(
      { role: user.role, type: "access" },
      { sign: { sub: user.id, expiresIn: "10m" } }
    );

    // 5. Gera um novo Refresh Token (7 dias) com o `jti` já registrado.
    const refreshToken = await reply.jwtSign(
      { type: "refresh", jti: newJti },
      { sign: { sub: user.id, expiresIn: "7d" } }
    );

    return reply
      .setCookie("refreshToken", refreshToken, {
        path: "/",
        secure: true,
        sameSite: true,
        httpOnly: true,
      })
      .status(200)
      .send({ token });
  } catch (err) {
    if (err instanceof InvalidRefreshTokenError) {
      throw err;
    }
    throw new InvalidRefreshTokenError();
  }
}
