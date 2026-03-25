import { Request, Response } from "express";
import { prisma } from "../config/prisma";

export async function getUsers(_req: Request, res: Response) {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      role: true,
      color: true
    },
    orderBy: { id: "asc" }
  });

  return res.json(users);
}
