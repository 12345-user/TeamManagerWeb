import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../config/prisma";
import { env } from "../config/env";

export async function login(req: Request, res: Response) {
  const { id, password } = req.body as { id?: number; password?: string };
  if (!id || !password) return res.status(400).json({ message: "id and password are required" });

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return res.status(401).json({ message: "User not found" });

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(401).json({ message: "Wrong password" });

  const token = jwt.sign({ userId: String(user.id), role: user.role }, env.JWT_SECRET, {
    expiresIn: "7d"
  });

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      role: user.role,
      color: user.color
    }
  });
}
