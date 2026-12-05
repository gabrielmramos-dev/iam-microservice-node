import "@fastify/jwt";

declare module "@fastify/jwt" {
  export interface FastifyJWT {
    user: {
      sub: string;
      role: "ADMIN" | "MEMBER";
      // Conceito: `type` distingue os dois tokens que o serviço emite (#3).
      // Access (10 min) abre rotas protegidas; refresh (7 dias) só renova
      // tokens. Sem essa claim, um refresh era aceito no lugar do access.
      type: "access" | "refresh";
      jti?: string;
    };
  }
}
