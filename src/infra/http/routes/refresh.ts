import type { FastifyInstance } from "fastify";
import { refreshController } from "../controllers/users/refresh.js";
import { logoutController } from "../controllers/users/logout.js";
import { refreshSchema, logoutSchema } from "../schemas/users.schema.js";

export async function refreshToken(app: FastifyInstance) {
  app.patch("/token/refresh", { schema: refreshSchema }, refreshController);
  app.post("/token/logout", { schema: logoutSchema }, logoutController);
}
