import type { FastifyReply, FastifyRequest } from "fastify";
import { makeListUsersUseCase } from "../../../../modules/users/use-cases/factories/make-list-users-use-case.js";

export async function listUsersController(
  _request: FastifyRequest,
  reply: FastifyReply
) {
  const listUsersUseCase = makeListUsersUseCase();
  const { users } = await listUsersUseCase.execute();

  return reply.status(200).send({ users });
}
