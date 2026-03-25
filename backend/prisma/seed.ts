import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const adminUsers = [
    { id: 10001, name: "admin-1", password: "Admin@10001", color: "#DC2626" },
    { id: 10002, name: "admin-2", password: "Admin@10002", color: "#F97316" }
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
    { id: 20001, name: "alice", password: "Emp@20001", color: "#2563EB" },
    { id: 20002, name: "bob", password: "Emp@20002", color: "#16A34A" },
    { id: 20003, name: "carol", password: "Emp@20003", color: "#9333EA" }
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

  /** 已有任务按负责人、任务 id 顺序补齐 ownerTaskIndex，并重置各负责人的 nextOwnerTaskIndex（删除过的序号不回收，由 next 继续递增） */
  const tasks = await prisma.task.findMany({ orderBy: { id: "asc" } });
  const byOwner = new Map<number, typeof tasks>();
  for (const t of tasks) {
    if (!byOwner.has(t.ownerId)) byOwner.set(t.ownerId, []);
    byOwner.get(t.ownerId)!.push(t);
  }
  for (const [ownerId, list] of byOwner) {
    let i = 1;
    for (const t of list) {
      await prisma.task.update({
        where: { id: t.id },
        data: { ownerTaskIndex: i }
      });
      i++;
    }
    await prisma.user.update({
      where: { id: ownerId },
      data: { nextOwnerTaskIndex: list.length + 1 }
    });
  }
  const ownersWithTasks = new Set(byOwner.keys());
  const allUsers = await prisma.user.findMany({ select: { id: true } });
  for (const u of allUsers) {
    if (!ownersWithTasks.has(u.id)) {
      await prisma.user.update({
        where: { id: u.id },
        data: { nextOwnerTaskIndex: 1 }
      });
    }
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
