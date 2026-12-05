import { PrismaUsersRepository } from "../../prisma/prisma-users-repository.js";
import { RefreshAccessTokenUseCase } from "../refresh-access-token/refresh-access-token.use-case.js";

export function makeRefreshAccessTokenUseCase() {
  const usersRepository = new PrismaUsersRepository();
  const useCase = new RefreshAccessTokenUseCase(usersRepository);
  return useCase;
}
