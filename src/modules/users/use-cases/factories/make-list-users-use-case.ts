import { PrismaUsersRepository } from "../../prisma/prisma-users-repository.js";
import { ListUsersUseCase } from "../list-users/list-users.use-case.js";

export function makeListUsersUseCase() {
  const usersRepository = new PrismaUsersRepository();
  const useCase = new ListUsersUseCase(usersRepository);
  return useCase;
}
