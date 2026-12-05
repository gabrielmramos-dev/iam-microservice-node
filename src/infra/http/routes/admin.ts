import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { verifyJWT } from "../middlewares/verify-jwt.js";
import { verifyUserRole } from "../middlewares/verify-user-role.js";
import { listUsersSchema } from "../schemas/users.schema.js";
import { listUsersController } from "../controllers/users/list-users.js";

// Conceito: RBAC só existe de verdade quando há uma rota que exige um papel
// (#9). `GET /admin/users` passa por dois middlewares em ordem: primeiro
// `verifyJWT` (quem você é + token access), depois `verifyUserRole("ADMIN")`
// (o que você pode). MEMBER autenticado responde 403; sem token, 401.
export async function adminRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/admin/users",
    {
      onRequest: [verifyJWT, verifyUserRole("ADMIN")],
      schema: listUsersSchema,
    },
    listUsersController
  );
}
