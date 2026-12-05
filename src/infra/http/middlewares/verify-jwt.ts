import type { FastifyReply, FastifyRequest } from "fastify";

// Conceito: o JWT de access só vale no header `Authorization: Bearer ...`.
// Antes, o plugin `@fastify/jwt` estava configurado para ler também o
// cookie `refreshToken`, então `GET /me` aceitava o refresh token só pelo
// cookie (#2). A configuração de cookie foi removida do plugin em
// `src/infra/http/app.ts`, então `jwtVerify()` aqui lê só o header.
export async function verifyJWT(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
  } catch (err) {
    return reply.status(401).send({ message: "Unauthorized" });
  }

  // Um refresh token válido não abre rota protegida: o `type` precisa ser
  // "access" (#3). Sem isso, o refresh de 7 dias valia como access de 10 min.
  if (request.user.type !== "access") {
    return reply.status(401).send({ message: "Unauthorized" });
  }
}
