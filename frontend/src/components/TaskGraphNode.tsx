import { memo } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { Tooltip } from "antd";

const CLICK_INSET_PX = 18;

export const TaskGraphNode = memo(function TaskGraphNode({
  id,
  data
}: NodeProps<{
  taskTitle: string;
  taskSummary: string;
  taskTimeRange?: string;
  taskQuadrant?: string;
  taskType?: "PROJECT" | "MILESTONE";
  isFollowing?: boolean;
  handleColor?: string;
  onCenterClick?: (nodeId: string) => void | Promise<void>;
}>) {
  const summary = (data.taskSummary || "").trim() || "暂无简介";
  const timeRange = (data.taskTimeRange || "").trim() || "未设置";
  const quadrant = (data.taskQuadrant || "").trim() || "未设置";
  const tooltipContent = (
    <div style={{ maxWidth: 320, lineHeight: 1.45 }}>
      <div><strong>简介：</strong>{summary}</div>
      <div><strong>时间：</strong>{timeRange}</div>
      <div><strong>紧急/重要：</strong>{quadrant}</div>
    </div>
  );

  return (
    <>
      <Handle
        type="target"
        position={Position.Top}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          width: 20,
          height: 20,
          borderRadius: "50%",
          background: "#ffffff",
          border: `3px solid ${data.handleColor || "#9ca3af"}`,
          // 将连接点“中心”尽量压在节点外边框上（避免视觉上落在边框内部）
          top: -8
        }}
      />
      <div style={{ width: "100%", height: "100%", position: "relative" }}>
        <Tooltip title={tooltipContent} placement="top" mouseEnterDelay={0.2}>
          <div
            style={{
              position: "absolute",
              inset: CLICK_INSET_PX,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: data.isFollowing ? "move" : "pointer",
              touchAction: "none"
            }}
            onClick={(e) => {
              e.stopPropagation();
              void data.onCenterClick?.(id);
            }}
          >
            <div
              style={{
                textAlign: "center",
                // 方形节点文字可换行并限制行数，避免溢出截断
                whiteSpace: data.taskType === "PROJECT" ? "normal" : "pre-wrap",
                wordBreak: data.taskType === "PROJECT" ? "break-word" : "normal",
                padding: data.taskType === "PROJECT" ? 6 : 8,
                fontWeight: 600,
                userSelect: "none",
                pointerEvents: "none",
                lineHeight: data.taskType === "PROJECT" ? 1.15 : undefined,
                fontSize: data.taskType === "PROJECT" ? 13 : undefined,
                display: data.taskType === "PROJECT" ? "-webkit-box" : undefined,
                WebkitLineClamp: data.taskType === "PROJECT" ? 3 : undefined,
                WebkitBoxOrient: data.taskType === "PROJECT" ? "vertical" : undefined,
                overflow: data.taskType === "PROJECT" ? "hidden" : undefined
              }}
            >
              {data.taskTitle}
            </div>
          </div>
        </Tooltip>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          width: 20,
          height: 20,
          borderRadius: "50%",
          background: "#ffffff",
          border: `3px solid ${data.handleColor || "#9ca3af"}`,
          bottom: -8
        }}
      />
    </>
  );
});

export const taskGraphNodeTypes = { task: TaskGraphNode };
