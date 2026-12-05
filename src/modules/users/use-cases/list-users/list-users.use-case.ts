import type { IUsersRepository } from "../../repositories/users-repository.interface.js";

export interface ListUsersResponse {
  users: Array<{
    id: string;
    name: string | null;
    email: string;
    role: "ADMIN" | "MEMBER";
  }>;
}

// Conceito: a rota de admin existe para o RBAC ter algo real para proteger
// (#9). A resposta escolhe os campos explicitamente (allowlist): o hash da
// senha nunca sai do servidor, mesmo que o repositório o carregue.
export class ListUsersUseCase {
  constructor(private usersRepository: IUsersRepository) {}

  async execute(): Promise<ListUsersResponse> {
    const users = await this.usersRepository.findAll();

    return {
      users: users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      })),
    };
  }
}
