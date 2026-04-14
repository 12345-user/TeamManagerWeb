import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import dayjs from "dayjs";
import { message } from "antd";
import ReactFlow, {
  Background,
  Controls,
  type Connection,
  type Edge,
  type Node,
  ReactFlowProvider,
  useReactFlow
} from "reactflow";
import "reactflow/dist/style.css";
import { taskGraphNodeTypes } from "./TaskGraphNode";
import type { TaskItem, TaskLink } from "../types/models";

const NODE_W = 120;
const NODE_H = 120;

const statusBorderColor: Record<string, string> = {
  DONE: "#374151",
  NOT_STARTED: "#d1d5db",
  IN_PROGRESS: "#9ca3af"
};

const quadrantLabelMap: Record<string, string> = {
  IMPORTANT_NOT_URGENT: "重要不紧急",
  URGENT_NOT_IMPORTANT: "紧急不重要",
  URGENT_IMPORTANT: "紧急且重要",
  NOT_URGENT_NOT_IMPORTANT: "不重要不紧急"
};

function defaultPosition(index: number) {
  return { x: 150 + (index % 4) * 220, y: 80 + Math.floor(index / 4) * 140 };
}

function taskLayoutPosition(task: TaskItem, index: number) {
  if (task.graphPosX != null && task.graphPosY != null) {
    return { x: task.graphPosX, y: task.graphPosY };
  }
  return defaultPosition(index);
}

/** 在 ReactFlow 子树内使用 screenToFlowPosition，使节点中心跟随指针 */
function FollowPointerBridge({
  followingId,
  onPosition
}: {
  followingId: string | null;
  onPosition: (id: string, flowPos: { x: number; y: number }) => void;
}) {
  const { screenToFlowPosition } = useReactFlow();
  useEffect(() => {
    if (!followingId) return;
    let rafId = 0;
    let latestEvent: PointerEvent | null = null;
    const flush = () => {
      rafId = 0;
      if (!latestEvent) return;
      const p = screenToFlowPosition({ x: latestEvent.clientX, y: latestEvent.clientY });
      onPosition(followingId, { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 });
    };
    const onMove = (e: PointerEvent) => {
      latestEvent = e;
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(flush);
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [followingId, screenToFlowPosition, onPosition]);
  return null;
}

export type ProjectTaskGraphProps = {
  tasks: TaskItem[];
  links: TaskLink[];
  isAdmin: boolean;
  getOwnerColor: (ownerId: number, fallback?: string) => string;
  onConnectLink?: (sourceId: number, targetId: number) => Promise<void>;
  onSelectTask?: (taskId: number) => void;
  onPaneAddParent?: (pos: { x: number; y: number }) => void;
  onNodeAddChild?: (nodeId: number, pos: { x: number; y: number }) => void;
  /** 管理员确认跟随时写入 `graphPosX` / `graphPosY` 并刷新任务列表（由父级 `fetchData`） */
  onPersistGraphPosition?: (taskId: number, pos: { x: number; y: number }) => Promise<void>;
};

function ProjectTaskGraphInner({
  tasks,
  links,
  isAdmin,
  getOwnerColor,
  onConnectLink,
  onSelectTask,
  onPaneAddParent,
  onNodeAddChild,
  onPersistGraphPosition
}: ProjectTaskGraphProps) {
  const [followingId, setFollowingId] = useState<string | null>(null);
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null);
  const { screenToFlowPosition } = useReactFlow();

  const onPosition = useCallback((id: string, flowPos: { x: number; y: number }) => {
    setLivePos((cur) => {
      // Ignore sub-pixel jitter from pointer/viewport conversion to avoid visible flicker.
      if (cur && Math.abs(cur.x - flowPos.x) < 0.5 && Math.abs(cur.y - flowPos.y) < 0.5) return cur;
      return flowPos;
    });
  }, []);

  const persistCurrentFollow = useCallback(async (): Promise<boolean> => {
    if (!followingId || livePos == null || !onPersistGraphPosition) return true;
    try {
      await onPersistGraphPosition(Number(followingId), livePos);
      return true;
    } catch {
      message.error("保存节点位置失败，请重试");
      return false;
    }
  }, [followingId, livePos, onPersistGraphPosition]);

  const handleCenterClick = useCallback(
    async (nodeId: string) => {
      if (!isAdmin || !onPersistGraphPosition) return;

      const idx = tasks.findIndex((t) => String(t.id) === nodeId);
      if (idx < 0) return;

      const enterFollow = () => {
        setFollowingId(nodeId);
        setLivePos(taskLayoutPosition(tasks[idx], idx));
      };

      if (followingId === null) {
        enterFollow();
        return;
      }

      if (followingId === nodeId) {
        if (!(await persistCurrentFollow())) return;
        setFollowingId(null);
        setLivePos(null);
        return;
      }

      if (!(await persistCurrentFollow())) return;
      enterFollow();
    },
    [isAdmin, onPersistGraphPosition, followingId, tasks, persistCurrentFollow]
  );

  const handlePaneClick = useCallback(async () => {
    if (followingId === null || !onPersistGraphPosition) return;
    if (!(await persistCurrentFollow())) return;
    setFollowingId(null);
    setLivePos(null);
  }, [followingId, onPersistGraphPosition, persistCurrentFollow]);

  const handlePaneContextMenu = useCallback(
    (event: MouseEvent) => {
      if (!isAdmin || !onPaneAddParent) return;
      event.preventDefault();
      const p = screenToFlowPosition({ x: event.clientX, y: event.clientY });
      onPaneAddParent({ x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 });
    },
    [isAdmin, onPaneAddParent, screenToFlowPosition]
  );

  const nodes: Node[] = useMemo(
    () =>
      tasks.map((task, index) => {
        const id = String(task.id);
        const fill = getOwnerColor(task.ownerId, task.ownerColor);
        const pos =
          followingId === id && livePos != null ? livePos : taskLayoutPosition(task, index);
        const active = followingId === id;
        const borderRadius = task.taskType === "PROJECT" ? 0 : "50%";
        const statusColor = statusBorderColor[task.status] || "#9ca3af";
        return {
          id,
          type: "task" as const,
          position: pos,
          draggable: false,
          style: {
            borderRadius,
            width: NODE_W,
            height: NODE_H,
            background: fill,
            color: "#ffffff",
            border: `8px solid ${statusColor}`,
            outline: active ? "3px solid #1677ff" : undefined,
            userSelect: "none" as const,
            boxShadow: active ? "0 0 12px rgba(22, 119, 255, 0.45)" : undefined
          },
          data: {
            taskTitle: task.title,
            taskSummary: task.summary,
            taskTimeRange: `${dayjs(task.startAt).format("YYYY-MM-DD HH:mm")} ~ ${dayjs(task.endAt).format("YYYY-MM-DD HH:mm")}`,
            taskQuadrant: quadrantLabelMap[task.quadrant] || task.quadrant,
            isFollowing: active,
            handleColor: statusColor,
            onCenterClick: () => {
              onSelectTask?.(Number(id));
              void handleCenterClick(id);
            },
            onSelectNode: () => onSelectTask?.(Number(id))
          }
        };
      }),
    [tasks, getOwnerColor, followingId, livePos, handleCenterClick, onSelectTask]
  );

  const edges: Edge[] = useMemo(
    () =>
      links.map((l) => ({
        id: `${l.sourceId}-${l.targetId}`,
        source: String(l.sourceId),
        target: String(l.targetId),
        animated: true
      })),
    [links]
  );

  const handleConnect = useCallback(
    async (params: Connection) => {
      if (!isAdmin || !onConnectLink || !params.source || !params.target) return;
      await onConnectLink(Number(params.source), Number(params.target));
    },
    [isAdmin, onConnectLink]
  );

  const followingActive = isAdmin && followingId !== null;

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={taskGraphNodeTypes}
      onConnect={isAdmin ? handleConnect : undefined}
      nodesConnectable={isAdmin}
      nodesDraggable={false}
      // 节点“移动跟随”只允许由节点中心点击区触发，边框与 Handle 不触发
      onPaneClick={() => {
        void handlePaneClick();
      }}
      onPaneContextMenu={handlePaneContextMenu}
      onNodeContextMenu={(event, node) => {
        if (!isAdmin || !onNodeAddChild) return;
        event.preventDefault();
        onSelectTask?.(Number(node.id));
        const p = screenToFlowPosition({ x: event.clientX, y: event.clientY });
        onNodeAddChild(Number(node.id), { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 });
      }}
      panOnDrag={!followingActive}
      onInit={(inst) => {
        void inst.fitView({ padding: 0.2 });
      }}
    >
      <FollowPointerBridge followingId={isAdmin ? followingId : null} onPosition={onPosition} />
      <Controls />
      <Background />
    </ReactFlow>
  );
}

export function ProjectTaskGraph(props: ProjectTaskGraphProps) {
  return (
    <div style={{ width: "100%", height: 600 }}>
      <ReactFlowProvider>
        <ProjectTaskGraphInner {...props} />
      </ReactFlowProvider>
    </div>
  );
}
