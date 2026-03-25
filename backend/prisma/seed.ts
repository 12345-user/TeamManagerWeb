import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const adminUsers = [
    { id: 10001, name: "RovinLin1314", password: "13985182818", color: "#991B1B" },
    { id: 10002, name: "Huli1314", password: "18585868389", color: "#EF4444" },
    { id: 10003, name: "Sivvan", password: "18984370512", color: "#FCA5A5" },
    { id: 10004, name: "LYH520103", password: "13017472284", color: "#1E3A8A" },
    { id: 10005, name: "备用管理员", password: "18302508831", color: "#111827" }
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
    { id: 10006, name: "章鱼", password: "12345", color: "#93C5FD" },
    { id: 10007, name: "管家", password: "12345", color: "#FACC15" },
    { id: 10008, name: "员工1", password: "12345", color: "#FDE68A" },
    { id: 10009, name: "员工2", password: "12345", color: "#22C55E" },
    { id: 10010, name: "员工3", password: "12345", color: "#86EFAC" }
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
