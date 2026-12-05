import { prisma } from "../../../infra/database/prisma.js";
import type { IRefreshTokensRepository } from "../repositories/refresh-tokens-repository.interface.js";
import type { RefreshToken } from "../refresh-token.js";

export class PrismaRefreshTokensRepository
  implements IRefreshTokensRepository
{
  async create(data: {
    tokenHash: string;
    userId: string;
    expiresAt: Date;
  }): Promise<RefreshToken> {
    return await prisma.refreshToken.create({ data });
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    return await prisma.refreshToken.findUnique({ where: { tokenHash } });
  }

  async revoke(id: string): Promise<void> {
    await prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
