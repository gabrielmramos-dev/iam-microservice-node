import { expect, it, describe, beforeEach } from "vitest";
import { RefreshAccessTokenUseCase } from "./refresh-access-token.use-case.js";
import { InMemoryUsersRepository } from "../../repositories/in-memory/in-memory-users-repository.js";
import { InvalidRefreshTokenError } from "../../../../core/errors/invalid-refresh-token-error.js";
import { hash } from "bcrypt";

// Conceito: o refresh não confia no que veio dentro do token (role pode estar
// desatualizado ou o usuário pode nem existir mais). Ele usa o `sub` só como
// chave para buscar o usuário no banco e devolve o role atual de lá (#12, #13).
describe("Refresh Access Token Use Case", () => {
  let usersRepository: InMemoryUsersRepository;
  let sut: RefreshAccessTokenUseCase;

  beforeEach(() => {
    usersRepository = new InMemoryUsersRepository();
    sut = new RefreshAccessTokenUseCase(usersRepository);
  });

  it("should return the user with the current role from the database", async () => {
    const created = await usersRepository.create({
      name: "Admin",
      email: "admin@example.com",
      password_hash: await hash("123456", 10),
      role: "ADMIN",
    });

    const { user } = await sut.execute({ userId: created.id });

    expect(user.id).toEqual(created.id);
    expect(user.role).toEqual("ADMIN");
  });

  it("should reject with 401 when the user no longer exists (#13)", async () => {
    await expect(() =>
      sut.execute({ userId: "usuario-que-nao-existe" })
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });
});
