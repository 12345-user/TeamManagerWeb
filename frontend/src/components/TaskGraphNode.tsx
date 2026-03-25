import { memo, useRef, type PointerEvent } from "react";
import { Handle, NodeProps, Position } from "reactflow";
import { Tooltip } from "antd";

/** 左键长按该时间后，父组件将节点设为可拖动 */
const LONG_PRESS_MS = 500;

export const TaskGraphNode = memo(function TaskGraphNode({
  id,
  data
}: NodeProps<{
  taskTitle: string;
  taskSummary: string;
  onLongPressReady: (nodeId: string) => void;
}>) {
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      data.onLongPressReady?.(id);
    }, LONG_PRESS_MS);
  };

  const onPointerUp = () => {
    clearTimer();
  };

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
          cursor: "grab",
          touchAction: "none"
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        onPointerCancel={onPointerUp}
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
