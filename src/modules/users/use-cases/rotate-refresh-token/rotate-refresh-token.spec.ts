import { expect, it, describe, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { RotateRefreshTokenUseCase } from "./rotate-refresh-token.use-case.js";
import { InMemoryUsersRepository } from "../../repositories/in-memory/in-memory-users-repository.js";
import { InMemoryRefreshTokensRepository } from "../../repositories/in-memory/in-memory-refresh-tokens-repository.js";
import { InvalidRefreshTokenError } from "../../../../core/errors/invalid-refresh-token-error.js";
import { hash } from "bcrypt";

// Conceito: rotação significa "usou, perdeu a validade". Cada refresh
// revoga o token usado e emite outro; o token antigo nunca mais vale.
// Se alguém tentar usar um token já revogado, é sinal de roubo: todos os
// refresh tokens daquele login são revogados (detecção de reuso, #14).
describe("Rotate Refresh Token Use Case", () => {
  let usersRepository: InMemoryUsersRepository;
  let refreshTokensRepository: InMemoryRefreshTokensRepository;
  let sut: RotateRefreshTokenUseCase;

  const hashJti = (jti: string) =>
    createHash("sha256").update(jti).digest("hex");
  const in7Days = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  beforeEach(() => {
    usersRepository = new InMemoryUsersRepository();
    refreshTokensRepository = new InMemoryRefreshTokensRepository();
    sut = new RotateRefreshTokenUseCase(usersRepository, refreshTokensRepository);
  });

  async function setupUserWithToken() {
    const user = await usersRepository.create({
      name: "Usuário",
      email: "usuario@example.com",
      password_hash: await hash("123456", 10),
    });
    const record = await refreshTokensRepository.create({
      tokenHash: hashJti("jti-original"),
      userId: user.id,
      expiresAt: in7Days(),
    });
    return { user, record };
  }

  it("should revoke the used token and issue another one", async () => {
    const { user } = await setupUserWithToken();

    const { user: rotatedUser } = await sut.execute({
      tokenHash: hashJti("jti-original"),
      newTokenHash: hashJti("jti-novo"),
      newExpiresAt: in7Days(),
    });

    expect(rotatedUser.id).toEqual(user.id);

    const oldRecord = await refreshTokensRepository.findByTokenHash(
      hashJti("jti-original")
    );
    expect(oldRecord?.revokedAt).not.toBeNull();

    const newRecord = await refreshTokensRepository.findByTokenHash(
      hashJti("jti-novo")
    );
    expect(newRecord?.revokedAt).toBeNull();
  });

  it("should reject a revoked token and revoke all tokens of that login (#14)", async () => {
    const { user } = await setupUserWithToken();
    await refreshTokensRepository.create({
      tokenHash: hashJti("jti-segunda-sessao"),
      userId: user.id,
      expiresAt: in7Days(),
    });

    // Primeira rotação: o token original é revogado.
    await sut.execute({
      tokenHash: hashJti("jti-original"),
      newTokenHash: hashJti("jti-novo"),
      newExpiresAt: in7Days(),
    });

    // Reuso do token original: 401 e revogação de tudo.
    await expect(() =>
      sut.execute({
        tokenHash: hashJti("jti-original"),
        newTokenHash: hashJti("jti-ataque"),
        newExpiresAt: in7Days(),
      })
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);

    const secondSession = await refreshTokensRepository.findByTokenHash(
      hashJti("jti-segunda-sessao")
    );
    expect(secondSession?.revokedAt).not.toBeNull();

    const rotated = await refreshTokensRepository.findByTokenHash(
      hashJti("jti-novo")
    );
    expect(rotated?.revokedAt).not.toBeNull();
  });

  it("should reject an unknown token hash", async () => {
    await expect(() =>
      sut.execute({
        tokenHash: hashJti("jti-que-nunca-existiu"),
        newTokenHash: hashJti("jti-novo"),
        newExpiresAt: in7Days(),
      })
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });

  it("should reject an expired token", async () => {
    const { user } = await setupUserWithToken();
    await refreshTokensRepository.create({
      tokenHash: hashJti("jti-expirado"),
      userId: user.id,
      expiresAt: new Date(Date.now() - 1000),
    });

    await expect(() =>
      sut.execute({
        tokenHash: hashJti("jti-expirado"),
        newTokenHash: hashJti("jti-novo"),
        newExpiresAt: in7Days(),
      })
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });

  it("should reject when the user no longer exists", async () => {
    const { user } = await setupUserWithToken();
    usersRepository.items = usersRepository.items.filter(
      (item) => item.id !== user.id
    );

    await expect(() =>
      sut.execute({
        tokenHash: hashJti("jti-original"),
        newTokenHash: hashJti("jti-novo"),
        newExpiresAt: in7Days(),
      })
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });
});
