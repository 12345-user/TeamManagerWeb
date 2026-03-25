export type UserRole = "ADMIN" | "EMPLOYEE";

export type TaskStatus = "NOT_STARTED" | "IN_PROGRESS" | "DONE";
export type TaskQuadrant =
  | "IMPORTANT_NOT_URGENT"
  | "URGENT_NOT_IMPORTANT"
  | "URGENT_IMPORTANT"
  | "NOT_URGENT_NOT_IMPORTANT";

export interface UserInfo {
  id: number;
  name: string;
  role: UserRole;
  color: string;
}

export interface TeamUser {
  id: number;
  name: string;
  role: UserRole;
  color: string;
}

export interface Assistant {
  id: number;
  name: string;
}

export interface TaskItem {
  id: number;
  title: string;
  summary: string;
  ownerId: number;
  ownerName: string;
  ownerColor: string;
  /** 负责人在其个人任务中的序号，从 1 递增且不回收 */
  ownerTaskIndex: number | null;
  assistants: Assistant[];
  startAt: string;
  endAt: string;
  status: TaskStatus;
  quadrant: TaskQuadrant;
}

export interface TaskLink {
  id: number;
  sourceId: number;
  targetId: number;
}
