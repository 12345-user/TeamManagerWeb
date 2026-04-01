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
  handleColor?: string;
  onCenterClick?: () => void;
  onSelectNode?: () => void;
}>) {
  const summary = (data.taskSummary || "").trim() || "暂无简介";
  const timeRange = (data.taskTimeRange || "").trim() || "未设置";
  const quadrant = (data.taskQuadrant || "").trim() || "未设置";
  const handleColor = data.handleColor || "#9ca3af";
  const onCenterClick = data.onCenterClick;
  const onSelectNode = data.onSelectNode;

  // 节点交互需求：
  // 1) 边框/连接点不触发“跟随移动”
  // 2) 仅中心点击区触发（避免误点边框/Handle）
  const CLICK_INSET_PX = 24;

  // 连接点 Handle：扩大为原来的两倍，并通过 top/bottom 偏移让其中心仍落在边框上。
  // 父组件节点边框厚度已设置为 8px，因此这里以 8px 偏移对齐。
  const HANDLE_SIZE_PX = 20;
  const HANDLE_OFFSET_PX = 8;
  const tooltipContent = (
    <div style={{ maxWidth: 320, lineHeight: 1.45 }}>
      <div><strong>简介：</strong>{summary}</div>
      <div><strong>时间：</strong>{timeRange}</div>
      <div><strong>紧急/重要：</strong>{quadrant}</div>
    </div>
  );

  return (
    <>
      <Tooltip title={tooltipContent} placement="top" mouseEnterDelay={0.2}>
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            position: "relative",
            alignItems: "center",
            justifyContent: "center",
            touchAction: "none"
          }}
        >
          {/* 仅中心点击区响应跟随模式；边框/Handle 由于不在 inset 内，因此不会触发移动 */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              onSelectNode?.();
              onCenterClick?.();
            }}
            style={{
              position: "absolute",
              inset: CLICK_INSET_PX,
              cursor: data.isFollowing ? "move" : "pointer",
              background: "transparent"
            }}
          />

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

      <Handle
        type="target"
        position={Position.Top}
        style={{
          top: -HANDLE_OFFSET_PX,
          width: HANDLE_SIZE_PX,
          height: HANDLE_SIZE_PX,
          background: "#ffffff",
          border: `3px solid ${handleColor}`,
          borderRadius: "50%"
        }}
        onPointerDown={(e) => e.stopPropagation()}
      />

      <Handle
        type="source"
        position={Position.Bottom}
        style={{
          bottom: -HANDLE_OFFSET_PX,
          width: HANDLE_SIZE_PX,
          height: HANDLE_SIZE_PX,
          background: "#ffffff",
          border: `3px solid ${handleColor}`,
          borderRadius: "50%"
        }}
        onPointerDown={(e) => e.stopPropagation()}
      />
    </>
  );
});

export const taskGraphNodeTypes = { task: TaskGraphNode };
