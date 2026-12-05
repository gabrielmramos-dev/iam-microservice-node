import { PrismaUsersRepository } from "../../prisma/prisma-users-repository.js";
import { PrismaRefreshTokensRepository } from "../../prisma/prisma-refresh-tokens-repository.js";
import { RotateRefreshTokenUseCase } from "../rotate-refresh-token/rotate-refresh-token.use-case.js";

export function makeRotateRefreshTokenUseCase() {
  const usersRepository = new PrismaUsersRepository();
  const refreshTokensRepository = new PrismaRefreshTokensRepository();
  const useCase = new RotateRefreshTokenUseCase(
    usersRepository,
    refreshTokensRepository
  );
  return useCase;
}
