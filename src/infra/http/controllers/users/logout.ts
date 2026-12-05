import type { FastifyReply, FastifyRequest } from "fastify";
import { makeLogoutUseCase } from "../../../../modules/users/use-cases/factories/make-logout-use-case.js";
import { hashRefreshToken } from "../../../../modules/users/refresh-token-hash.js";

// Conceito: o logout revoga o refresh token atual e limpa o cookie (#14).
// Ele é idempotente e não vaza informação: sem cookie, com cookie inválido
// ou com cookie já revogado, a resposta é a mesma (200 + cookie limpo).
// O access token (10 min) segue válido até expirar — não há revogação para
// ele —, mas sem o refresh a sessão não se renova.
export async function logoutController(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const refreshTokenCookie = request.cookies.refreshToken;

  if (refreshTokenCookie) {
    try {
      const decoded = request.server.jwt.verify(refreshTokenCookie) as {
        type?: string;
        jti?: string;
      };

      if (decoded.type === "refresh" && decoded.jti) {
        const logoutUseCase = makeLogoutUseCase();
        await logoutUseCase.execute({
          tokenHash: hashRefreshToken(decoded.jti),
        });
      }
    } catch {
      // Cookie inválido ou expirado: nada para revogar, só limpar o cookie.
    }
  }

  return reply
    .clearCookie("refreshToken", { path: "/" })
    .status(200)
    .send({ message: "Logged out." });
}
