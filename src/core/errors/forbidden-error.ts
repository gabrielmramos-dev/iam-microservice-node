import { AppError } from "./app-error.js";

// Conceito: 401 e 403 são coisas diferentes. 401 = "não sei quem você é"
// (sem token ou token inválido). 403 = "sei quem você é, mas você não pode"
// (autenticado, sem o papel necessário). Usar 401 para falta de papel
// esconde o motivo real e confunde quem consome a API (#15).
export class ForbiddenError extends AppError {
  statusCode = 403;

  constructor() {
    super("Forbidden: Insufficient permissions.");
  }
}
