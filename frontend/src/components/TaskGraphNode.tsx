import { memo } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { Tooltip } from "antd";

export const TaskGraphNode = memo(function TaskGraphNode({
  data
}: NodeProps<{
  taskTitle: string;
  taskSummary: string;
  taskTimeRange?: string;
  taskQuadrant?: string;
  isFollowing?: boolean;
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
      <Handle type="target" position={Position.Top} />
      <Tooltip title={tooltipContent} placement="top" mouseEnterDelay={0.2}>
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: data.isFollowing ? "move" : "pointer",
            touchAction: "none"
          }}
        >
          <div
            style={{
              textAlign: "center",
              whiteSpace: "pre-wrap",
              padding: 8,
              fontWeight: 600,
              userSelect: "none",
              pointerEvents: "none"
            }}
          >
            {data.taskTitle}
          </div>
        </div>
      </Tooltip>
      <Handle type="source" position={Position.Bottom} />
    </>
  );
});

export const taskGraphNodeTypes = { task: TaskGraphNode };
