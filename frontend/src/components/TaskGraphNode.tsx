import { memo } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { Tooltip } from "antd";

export const TaskGraphNode = memo(function TaskGraphNode({
  data
}: NodeProps<{
  taskTitle: string;
  taskSummary: string;
  isFollowing?: boolean;
}>) {
  return (
    <>
      <Handle type="target" position={Position.Top} />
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
        <Tooltip title={data.taskSummary || "暂无简介"}>
          <div
            style={{
              textAlign: "center",
              whiteSpace: "pre-wrap",
              padding: 8,
              fontWeight: 600,
              pointerEvents: "none",
              userSelect: "none"
            }}
          >
            {data.taskTitle}
          </div>
        </Tooltip>
      </div>
      <Handle type="source" position={Position.Bottom} />
    </>
  );
});

export const taskGraphNodeTypes = { task: TaskGraphNode };
