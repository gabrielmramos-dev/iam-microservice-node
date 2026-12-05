import type { IUsersRepository } from "../../repositories/users-repository.interface.js";
import type {
  RefreshAccessTokenRequest,
  RefreshAccessTokenResponse,
} from "./refresh-access-token.dto.js";
import { InvalidRefreshTokenError } from "../../../../core/errors/invalid-refresh-token-error.js";

// Conceito: o refresh não confia no conteúdo do token. O `sub` do JWT só
// diz qual usuário buscar; o `role` que vai para o access token novo é lido
// do banco neste momento (#12). Se o usuário foi apagado, o refresh morre
// com 401 (#13) — um token assinado não é prova de que o usuário existe.
export class RefreshAccessTokenUseCase {
  constructor(private usersRepository: IUsersRepository) {}

  async execute({
    userId,
  }: RefreshAccessTokenRequest): Promise<RefreshAccessTokenResponse> {
    const user = await this.usersRepository.findById(userId);

    if (!user) {
      throw new InvalidRefreshTokenError();
    }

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
