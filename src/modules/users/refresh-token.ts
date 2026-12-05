// Tipo de domínio do refresh token. Não importa nada do Prisma: os use
// cases trabalham com este formato, e só a implementação Prisma conhece o
// modelo gerado (a conversão vive em `prisma-refresh-tokens-repository.ts`).
export interface RefreshToken {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}
