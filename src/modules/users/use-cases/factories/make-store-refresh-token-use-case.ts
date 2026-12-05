import { PrismaRefreshTokensRepository } from "../../prisma/prisma-refresh-tokens-repository.js";
import { StoreRefreshTokenUseCase } from "../store-refresh-token/store-refresh-token.use-case.js";

export function makeStoreRefreshTokenUseCase() {
  const refreshTokensRepository = new PrismaRefreshTokensRepository();
  const useCase = new StoreRefreshTokenUseCase(refreshTokensRepository);
  return useCase;
}
