import type { IRefreshTokensRepository } from "../../repositories/refresh-tokens-repository.interface.js";

// Conceito: logout é revogar o refresh token atual (#14). O access token
// (10 min) continua válido até expirar — sem lista de revogação para ele,
// não há como matá-lo antes —, mas sem o refresh não há como renovar a
// sessão. O logout é idempotente: se o token não existe, não há nada para
// revogar e mesmo assim responde sucesso.
export class LogoutUseCase {
  constructor(private refreshTokensRepository: IRefreshTokensRepository) {}

  async execute({ tokenHash }: { tokenHash: string }): Promise<void> {
    const record =
      await this.refreshTokensRepository.findByTokenHash(tokenHash);

    if (record && !record.revokedAt) {
      await this.refreshTokensRepository.revoke(record.id);
    }
  }
}
