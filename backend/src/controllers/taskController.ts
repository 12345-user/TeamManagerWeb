import { Request, Response } from "express";
import { TaskQuadrant, TaskStatus } from "@prisma/client";
import { prisma } from "../config/prisma";

function isValidAssistants(value: unknown): value is Array<{ id: number; name: string }> {
  if (!Array.isArray(value)) return false;
  return value.every((item) => typeof item?.id === "number" && typeof item?.name === "string");
}

async function createsCycle(sourceId: number, targetId: number) {
  const links = await prisma.taskLink.findMany({
    select: { sourceId: true, targetId: true }
  });
  const graph = new Map<number, number[]>();
  for (const link of links) {
    if (!graph.has(link.sourceId)) graph.set(link.sourceId, []);
    graph.get(link.sourceId)!.push(link.targetId);
  }
  // Simulate adding source -> target, then check whether target can reach source.
  if (!graph.has(sourceId)) graph.set(sourceId, []);
  graph.get(sourceId)!.push(targetId);

  const stack = [targetId];
  const visited = new Set<number>();
  while (stack.length) {
    const node = stack.pop()!;
    if (node === sourceId) return true;
    if (visited.has(node)) continue;
    visited.add(node);
    const next = graph.get(node) || [];
    for (const n of next) stack.push(n);
  }
  return false;
}

export async function getAllTasks(_req: Request, res: Response) {
  const tasks = await prisma.task.findMany({ orderBy: { startAt: "asc" } });
  return res.json(tasks);
}

export async function getMyTasks(req: Request, res: Response) {
  const userId = (req as Request & { user: { userId: number } }).user.userId;
  const tasks = await prisma.task.findMany({
    where: { ownerId: userId },
    orderBy: { startAt: "asc" }
  });
  return res.json(tasks);
}

export async function createTask(req: Request, res: Response) {
  const {
    title,
    summary,
    ownerId,
    assistants,
    startAt,
    endAt,
    status,
    quadrant
  } = req.body as {
    title: string;
    summary: string;
    ownerId: number;
    assistants: Array<{ id: number; name: string }>;
    startAt: string;
    endAt: string;
    status: TaskStatus;
    quadrant: TaskQuadrant;
  };

  if (!title || !summary || !ownerId || !startAt || !endAt || !quadrant) {
    return res.status(400).json({ message: "Missing required fields" });
  }
  if (new Date(startAt).getTime() >= new Date(endAt).getTime()) {
    return res.status(400).json({ message: "startAt must be earlier than endAt" });
  }
  if (!isValidAssistants(assistants || [])) {
    return res.status(400).json({ message: "assistants must be an array of {id, name}" });
  }

  const ownerExists = await prisma.user.findUnique({ where: { id: ownerId }, select: { id: true } });
  if (!ownerExists) {
    return res.status(400).json({ message: "Owner does not exist" });
  }

  const taskRow = await prisma.$transaction(async (tx) => {
    const u = await tx.user.findUniqueOrThrow({ where: { id: ownerId } });
    const idx = u.nextOwnerTaskIndex;
    const row = await tx.task.create({
      data: {
        title,
        summary,
        ownerId,
        ownerName: u.name,
        ownerColor: u.color,
        ownerTaskIndex: idx,
        assistants: assistants || [],
        startAt: new Date(startAt),
        endAt: new Date(endAt),
        status: status || TaskStatus.NOT_STARTED,
        quadrant
      }
    });
    await tx.user.update({
      where: { id: ownerId },
      data: { nextOwnerTaskIndex: { increment: 1 } }
    });
    return row;
  });

  return res.status(201).json(taskRow);
}

export async function updateTask(req: Request, res: Response) {
  const id = Number(req.params.id);
  const {
    title,
    summary,
    ownerId,
    assistants,
    startAt,
    endAt,
    status,
    quadrant
  } = req.body as {
    title: string;
    summary: string;
    ownerId: number;
    assistants: Array<{ id: number; name: string }>;
    startAt: string;
    endAt: string;
    status: TaskStatus;
    quadrant: TaskQuadrant;
  };

  if (!id || !title || !summary || !ownerId || !startAt || !endAt || !quadrant) {
    return res.status(400).json({ message: "Missing required fields" });
  }
  if (new Date(startAt).getTime() >= new Date(endAt).getTime()) {
    return res.status(400).json({ message: "startAt must be earlier than endAt" });
  }
  if (!isValidAssistants(assistants || [])) {
    return res.status(400).json({ message: "assistants must be an array of {id, name}" });
  }

  const [taskExists, owner] = await Promise.all([
    prisma.task.findUnique({ where: { id } }),
    prisma.user.findUnique({ where: { id: ownerId } })
  ]);
  if (!taskExists) return res.status(404).json({ message: "Task not found" });
  if (!owner) return res.status(400).json({ message: "Owner does not exist" });

  if (taskExists.ownerId === ownerId) {
    const task = await prisma.task.update({
      where: { id },
      data: {
        title,
        summary,
        ownerId,
        ownerName: owner.name,
        ownerColor: owner.color,
        assistants: assistants || [],
        startAt: new Date(startAt),
        endAt: new Date(endAt),
        status: status || TaskStatus.NOT_STARTED,
        quadrant
      }
    });
    return res.json(task);
  }

  const task = await prisma.$transaction(async (tx) => {
    const newOwner = await tx.user.findUniqueOrThrow({ where: { id: ownerId } });
    const idx = newOwner.nextOwnerTaskIndex;
    const row = await tx.task.update({
      where: { id },
      data: {
        title,
        summary,
        ownerId,
        ownerName: newOwner.name,
        ownerColor: newOwner.color,
        ownerTaskIndex: idx,
        assistants: assistants || [],
        startAt: new Date(startAt),
        endAt: new Date(endAt),
        status: status || TaskStatus.NOT_STARTED,
        quadrant
      }
    });
    await tx.user.update({
      where: { id: ownerId },
      data: { nextOwnerTaskIndex: { increment: 1 } }
    });
    return row;
  });

  return res.json(task);
}

export async function deleteTask(req: Request, res: Response) {
  const id = Number(req.params.id);
  await prisma.task.delete({ where: { id } });
  return res.json({ message: "deleted" });
}

export async function getTaskLinks(_req: Request, res: Response) {
  const links = await prisma.taskLink.findMany();
  return res.json(links);
}

export async function createTaskLink(req: Request, res: Response) {
  const { sourceId, targetId } = req.body as { sourceId: number; targetId: number };
  if (!sourceId || !targetId || sourceId === targetId) {
    return res.status(400).json({ message: "sourceId and targetId are required and should be different" });
  }
  const [sourceTask, targetTask] = await Promise.all([
    prisma.task.findUnique({ where: { id: sourceId } }),
    prisma.task.findUnique({ where: { id: targetId } })
  ]);
  if (!sourceTask || !targetTask) {
    return res.status(400).json({ message: "sourceId/targetId task not found" });
  }
  if (await createsCycle(sourceId, targetId)) {
    return res.status(400).json({ message: "Link rejected: this edge would create a cycle" });
  }

  const link = await prisma.taskLink.create({
    data: { sourceId, targetId }
  });

  return res.status(201).json(link);
}
