import { useCallback, useEffect, useMemo, useState } from "react";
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

function defaultPosition(index: number) {
  return { x: 150 + (index % 4) * 220, y: 80 + Math.floor(index / 4) * 140 };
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
    const onMove = (e: PointerEvent) => {
      const p = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      onPosition(followingId, { x: p.x - NODE_W / 2, y: p.y - NODE_H / 2 });
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [followingId, screenToFlowPosition, onPosition]);
  return null;
}

export type ProjectTaskGraphProps = {
  tasks: TaskItem[];
  links: TaskLink[];
  isAdmin: boolean;
  getOwnerColor: (ownerId: number, fallback?: string) => string;
  onConnectLink?: (sourceId: number, targetId: number) => Promise<void>;
};

function ProjectTaskGraphInner({
  tasks,
  links,
  isAdmin,
  getOwnerColor,
  onConnectLink
}: ProjectTaskGraphProps) {
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [followingId, setFollowingId] = useState<string | null>(null);

  const onPosition = useCallback((id: string, flowPos: { x: number; y: number }) => {
    setPositions((prev) => {
      const cur = prev[id];
      if (cur && cur.x === flowPos.x && cur.y === flowPos.y) return prev;
      return { ...prev, [id]: flowPos };
    });
  }, []);

  const nodes: Node[] = useMemo(
    () =>
      tasks.map((task, index) => {
        const id = String(task.id);
        const fill = getOwnerColor(task.ownerId, task.ownerColor);
        const pos = positions[id] ?? defaultPosition(index);
        const active = followingId === id;
        return {
          id,
          type: "task" as const,
          position: pos,
          draggable: false,
          style: {
            borderRadius: "50%",
            width: NODE_W,
            height: NODE_H,
            background: fill,
            color: "#ffffff",
            border: active ? "4px solid #ffffff" : `4px solid ${fill}`,
            outline: active ? "3px solid #1677ff" : undefined,
            userSelect: "none" as const,
            boxShadow: active ? "0 0 12px rgba(22, 119, 255, 0.45)" : undefined
          },
          data: {
            taskTitle: task.title,
            taskSummary: task.summary,
            isFollowing: active
          }
        };
      }),
    [tasks, getOwnerColor, positions, followingId]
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

  const onNodeClick = useCallback(
    (_evt: React.MouseEvent, node: Node) => {
      if (!isAdmin) return;
      if (followingId === null) {
        setFollowingId(node.id);
        return;
      }
      if (followingId === node.id) {
        setFollowingId(null);
        return;
      }
      setFollowingId(node.id);
    },
    [isAdmin, followingId]
  );

  const onPaneClick = useCallback(() => {
    if (followingId !== null) setFollowingId(null);
  }, [followingId]);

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
      onNodeClick={onNodeClick}
      onPaneClick={onPaneClick}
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
