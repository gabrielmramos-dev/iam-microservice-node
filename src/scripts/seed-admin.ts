import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";

// Conceito: não existe rota HTTP para criar o primeiro ADMIN, porque criar
// ADMIN por HTTP seria um buraco de segurança — qualquer um se promoveria
// (#16). O primeiro ADMIN nasce fora do HTTP, por este script, rodado por
// quem tem acesso ao banco:
//
//   npm run seed:admin -- admin@exemplo.com "Nome Admin" senha-forte
//
// Uso: só dados fictícios. A senha vem da linha de comando e nunca é
// commitada nem impressa.

const [email, name, password] = process.argv.slice(2);

if (!email || !name || !password) {
  console.error(
    "Uso: npm run seed:admin -- <email> <nome> <senha>\nExemplo: npm run seed:admin -- admin@exemplo.com \"Admin\" senha-forte"
  );
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const password_hash = await bcrypt.hash(password, 10);

const user = await prisma.user.upsert({
  where: { email },
  update: { role: "ADMIN" },
  create: { email, name, password_hash, role: "ADMIN" },
});

console.log(`ADMIN pronto: ${user.email} (id ${user.id})`);
await prisma.$disconnect();
