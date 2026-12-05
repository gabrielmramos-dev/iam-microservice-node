import { PrismaRefreshTokensRepository } from "../../prisma/prisma-refresh-tokens-repository.js";
import { LogoutUseCase } from "../logout/logout.use-case.js";

export function makeLogoutUseCase() {
  const refreshTokensRepository = new PrismaRefreshTokensRepository();
  const useCase = new LogoutUseCase(refreshTokensRepository);
  return useCase;
}
