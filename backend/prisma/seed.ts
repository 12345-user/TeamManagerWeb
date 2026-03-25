import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const adminUsers = [
    { id: 10001, name: "admin-1", password: "Admin@10001", color: "#111111" },
    { id: 10002, name: "admin-2", password: "Admin@10002", color: "#222222" }
  ];

  for (const user of adminUsers) {
    const hash = await bcrypt.hash(user.password, 10);
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        name: user.name,
        password: hash,
        role: Role.ADMIN,
        color: user.color
      },
      create: {
        id: user.id,
        name: user.name,
        password: hash,
        role: Role.ADMIN,
        color: user.color
      }
    });
  }

  const employeeUsers = [
    { id: 20001, name: "alice", password: "Emp@20001", color: "#4C8BF5" },
    { id: 20002, name: "bob", password: "Emp@20002", color: "#E67E22" },
    { id: 20003, name: "carol", password: "Emp@20003", color: "#9B59B6" }
  ];

  for (const user of employeeUsers) {
    const hash = await bcrypt.hash(user.password, 10);
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        name: user.name,
        password: hash,
        role: Role.EMPLOYEE,
        color: user.color
      },
      create: {
        id: user.id,
        name: user.name,
        password: hash,
        role: Role.EMPLOYEE,
        color: user.color
      }
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
