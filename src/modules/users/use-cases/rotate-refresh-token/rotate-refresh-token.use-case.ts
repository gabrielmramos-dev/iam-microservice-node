import type { IUsersRepository } from "../../repositories/users-repository.interface.js";
import type { IRefreshTokensRepository } from "../../repositories/refresh-tokens-repository.interface.js";
import { InvalidRefreshTokenError } from "../../../../core/errors/invalid-refresh-token-error.js";

export interface RotateRefreshTokenRequest {
  tokenHash: string;
  newTokenHash: string;
  newExpiresAt: Date;
}

export interface RotateRefreshTokenResponse {
  user: {
    id: string;
    email: string;
    name: string | null;
    role: "ADMIN" | "MEMBER";
  };
}

// Conceito: rotação com detecção de reuso (#14).
//
// 1. O token usado precisa existir no banco: um JWT com assinatura válida
//    mas sem registro é recusado (o `jti` é a identidade do token).
// 2. Se o token já estava revogado, alguém o reutilizou — e reutilizar um
//    token revogado é o sintoma clássico de roubo. A resposta é revogar
//    TODOS os refresh tokens daquele login: a sessão legítima morre junto,
//    mas o atacante perde tudo também.
// 3. O token usado é revogado e um novo registro é criado. O role do access
//    token novo vem do banco, como na parte 1 (#12).
export class RotateRefreshTokenUseCase {
  constructor(
    private usersRepository: IUsersRepository,
    private refreshTokensRepository: IRefreshTokensRepository
  ) {}

  async execute({
    tokenHash,
    newTokenHash,
    newExpiresAt,
  }: RotateRefreshTokenRequest): Promise<RotateRefreshTokenResponse> {
    const record =
      await this.refreshTokensRepository.findByTokenHash(tokenHash);

    if (!record) {
      throw new InvalidRefreshTokenError();
    }

    if (record.revokedAt) {
      await this.refreshTokensRepository.revokeAllForUser(record.userId);
      throw new InvalidRefreshTokenError();
    }

    if (record.expiresAt <= new Date()) {
      throw new InvalidRefreshTokenError();
    }

    const user = await this.usersRepository.findById(record.userId);

    if (!user) {
      throw new InvalidRefreshTokenError();
    }

    await this.refreshTokensRepository.revoke(record.id);
    await this.refreshTokensRepository.create({
      tokenHash: newTokenHash,
      userId: user.id,
      expiresAt: newExpiresAt,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }
}
