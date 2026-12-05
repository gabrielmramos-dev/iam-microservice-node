import { expect, it, describe, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { LogoutUseCase } from "./logout.use-case.js";
import { InMemoryRefreshTokensRepository } from "../../repositories/in-memory/in-memory-refresh-tokens-repository.js";

// Conceito: logout é revogar o refresh token atual. Sem registro no banco,
// não haveria nada para revogar — por isso o logout só existe depois da
// rotação (#14). O logout é idempotente: revogar um token que não existe
// (ou já foi revogado) não é erro.
describe("Logout Use Case", () => {
  let refreshTokensRepository: InMemoryRefreshTokensRepository;
  let sut: LogoutUseCase;

  const hashJti = (jti: string) =>
    createHash("sha256").update(jti).digest("hex");

  beforeEach(() => {
    refreshTokensRepository = new InMemoryRefreshTokensRepository();
    sut = new LogoutUseCase(refreshTokensRepository);
  });

  it("should revoke the current refresh token", async () => {
    const record = await refreshTokensRepository.create({
      tokenHash: hashJti("jti-sessao"),
      userId: "usuario-1",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    await sut.execute({ tokenHash: hashJti("jti-sessao") });

    const after = await refreshTokensRepository.findByTokenHash(
      hashJti("jti-sessao")
    );
    expect(after?.revokedAt).not.toBeNull();
    expect(after?.id).toEqual(record.id);
  });

  it("should not fail when the token does not exist", async () => {
    await expect(
      sut.execute({ tokenHash: hashJti("jti-inexistente") })
    ).resolves.toBeUndefined();
  });
});
