import type { FastifyReply, FastifyRequest } from "fastify";
import { ForbiddenError } from "../../../core/errors/forbidden-error.js";

// Conceito: quem está autenticado mas não tem o papel responde 403, não 401
// (#15). 401 diria "não sei quem você é"; 403 diz "sei quem você é, e você
// não pode". O erro próprio `ForbiddenError` carrega o status 403.
export function verifyUserRole(roleToVerify: "ADMIN" | "MEMBER") {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { role } = request.user;

    if (role !== roleToVerify) {
      throw new ForbiddenError();
    }
  };
}
