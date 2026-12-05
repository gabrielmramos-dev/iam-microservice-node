import type { IRefreshTokensRepository } from "../refresh-tokens-repository.interface.js";
import type { RefreshToken } from "../../refresh-token.js";
import { randomUUID } from "node:crypto";

export class InMemoryRefreshTokensRepository
  implements IRefreshTokensRepository
{
  public items: RefreshToken[] = [];

  async create(data: {
    tokenHash: string;
    userId: string;
    expiresAt: Date;
  }): Promise<RefreshToken> {
    const record: RefreshToken = {
      id: randomUUID(),
      tokenHash: data.tokenHash,
      userId: data.userId,
      expiresAt: data.expiresAt,
      revokedAt: null,
      createdAt: new Date(),
    };

    this.items.push(record);
    return record;
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    const record = this.items.find((item) => item.tokenHash === tokenHash);
    return record || null;
  }

  async revoke(id: string): Promise<void> {
    const record = this.items.find((item) => item.id === id);
    if (record) {
      record.revokedAt = new Date();
    }
  }

  async revokeAllForUser(userId: string): Promise<void> {
    for (const item of this.items) {
      if (item.userId === userId && !item.revokedAt) {
        item.revokedAt = new Date();
      }
    }
  }
}
