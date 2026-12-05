import type { IRefreshTokensRepository } from "../../repositories/refresh-tokens-repository.interface.js";

// Conceito: o login registra o refresh token que acabou de emitir. Sem esse
// registro, o refresh seguinte não teria como saber se o token é legítimo:
// qualquer JWT com assinatura válida e `type: "refresh"` passaria. O
// registro é o que transforma o refresh de "confia na assinatura" para
// "confia na assinatura E no banco" (#14).
export class StoreRefreshTokenUseCase {
  constructor(private refreshTokensRepository: IRefreshTokensRepository) {}

  async execute(data: {
    tokenHash: string;
    userId: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.refreshTokensRepository.create(data);
  }
}
