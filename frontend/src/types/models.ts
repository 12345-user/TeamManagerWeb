export type UserRole = "ADMIN" | "EMPLOYEE";

export type TaskStatus = "NOT_STARTED" | "IN_PROGRESS" | "DONE";
export type TaskQuadrant =
  | "IMPORTANT_NOT_URGENT"
  | "URGENT_NOT_IMPORTANT"
  | "URGENT_IMPORTANT"
  | "NOT_URGENT_NOT_IMPORTANT";

export type TaskType = "PROJECT" | "MILESTONE";

export interface UserInfo {
  /** 当前登录用户 id：按你的要求前端统一用 string，避免 int/string 混用导致类型/运行时不一致 */
  id: string;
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
  /** 链接图持久化坐标；缺省或均为空时用前端默认网格 */
  graphPosX?: number | null;
  graphPosY?: number | null;
  /** 项目类型：项目=方形，阶段性成果=圆形 */
  taskType: TaskType;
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
