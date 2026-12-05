import { createHash } from "node:crypto";

// Conceito: o identificador do refresh token é o `jti` (claim JWT). O banco
// guarda o SHA-256 dele, nunca o token nem o `jti` em claro. Assim, um
// vazamento do banco não entrega nenhum refresh token usável: o hash não
// pode ser "desfeito" para virar um JWT válido, e o JWT precisa da
// assinatura com o `JWT_SECRET` para passar na verificação.
export function hashRefreshToken(jti: string): string {
  return createHash("sha256").update(jti).digest("hex");
}
