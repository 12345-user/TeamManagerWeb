import { Request, Response } from "express";
import { TaskQuadrant, TaskStatus, TaskType } from "@prisma/client";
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
  const userIdStr = (req as Request & { user: { userId: string } }).user.userId;
  const userId = Number(userIdStr);
  if (!Number.isFinite(userId)) return res.status(403).json({ message: "Invalid user id" });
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
    quadrant,
    taskType
  } = req.body as {
    title: string;
    summary: string;
    ownerId: number;
    assistants: Array<{ id: number; name: string }>;
    startAt: string;
    endAt: string;
    status: TaskStatus;
    quadrant: TaskQuadrant;
    taskType: TaskType;
  };

  if (!title || !summary || !ownerId || !startAt || !endAt || !quadrant || !taskType) {
    return res.status(400).json({ message: "Missing required fields" });
  }
  if (new Date(startAt).getTime() >= new Date(endAt).getTime()) {
    return res.status(400).json({ message: "startAt must be earlier than endAt" });
  }
  if (!isValidAssistants(assistants || [])) {
    return res.status(400).json({ message: "assistants must be an array of {id, name}" });
  }

  const owner = await prisma.user.findUnique({ where: { id: ownerId } });
  if (!owner) {
    return res.status(400).json({ message: "Owner does not exist" });
  }

  const taskRow = await prisma.task.create({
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
      quadrant,
      taskType
    }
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
    quadrant,
    taskType
  } = req.body as {
    title: string;
    summary: string;
    ownerId: number;
    assistants: Array<{ id: number; name: string }>;
    startAt: string;
    endAt: string;
    status: TaskStatus;
    quadrant: TaskQuadrant;
    taskType: TaskType;
  };

  if (!id || !title || !summary || !ownerId || !startAt || !endAt || !quadrant || !taskType) {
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
      quadrant,
      taskType
    }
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

export async function deleteTaskLink(req: Request, res: Response) {
  const linkId = Number(req.params.linkId);
  if (!linkId || linkId !== Math.floor(linkId)) {
    return res.status(400).json({ message: "Invalid link id" });
  }
  const link = await prisma.taskLink.findUnique({ where: { id: linkId } });
  if (!link) return res.status(404).json({ message: "Link not found" });
  await prisma.taskLink.delete({ where: { id: linkId } });
  return res.json({ message: "deleted" });
}

const TASK_STATUSES: TaskStatus[] = [TaskStatus.NOT_STARTED, TaskStatus.IN_PROGRESS, TaskStatus.DONE];

/** 当前登录用户仅可更新「自己作为负责人」的任务状态（员工与管理员通用） */
export async function updateMyTaskStatus(req: Request, res: Response) {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: unknown };
  const userIdStr = (req as Request & { user: { userId: string } }).user.userId;
  const userId = Number(userIdStr);
  if (!Number.isFinite(userId)) return res.status(403).json({ message: "Invalid user id" });

  if (!id || id !== Math.floor(id)) {
    return res.status(400).json({ message: "Invalid task id" });
  }
  if (typeof status !== "string" || !TASK_STATUSES.includes(status as TaskStatus)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) return res.status(404).json({ message: "Task not found" });
  if (task.ownerId !== userId) {
    return res.status(403).json({ message: "You can only update status on tasks you own" });
  }

  const updated = await prisma.task.update({
    where: { id },
    data: { status: status as TaskStatus }
  });
  return res.json(updated);
}

export async function updateTaskGraphPosition(req: Request, res: Response) {
  const id = Number(req.params.id);
  const { graphPosX, graphPosY } = req.body as { graphPosX?: unknown; graphPosY?: unknown };
  if (!id || id !== Math.floor(id)) {
    return res.status(400).json({ message: "Invalid task id" });
  }
  if (typeof graphPosX !== "number" || typeof graphPosY !== "number" || !Number.isFinite(graphPosX) || !Number.isFinite(graphPosY)) {
    return res.status(400).json({ message: "graphPosX and graphPosY must be finite numbers" });
  }

  const exists = await prisma.task.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return res.status(404).json({ message: "Task not found" });

  const task = await prisma.task.update({
    where: { id },
    data: { graphPosX, graphPosY }
  });
  return res.json(task);
}
