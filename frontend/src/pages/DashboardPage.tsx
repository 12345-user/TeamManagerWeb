import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, DatePicker, Form, Input, Layout, Menu, Modal, Select, Space, Table, Tag, message } from "antd";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import ReactFlow, { Background, Controls, Edge } from "reactflow";
import "reactflow/dist/style.css";
import dayjs from "dayjs";
import { api } from "../api/client";
import { TaskItem, TaskLink, TeamUser } from "../types/models";
import { useAuth } from "../store/auth";
import { taskGraphNodeTypes } from "../components/TaskGraphNode";

type ViewKey = "overview" | "calendar" | "graph" | "admin";
const { Sider, Content } = Layout;

const statusStyleMap: Record<string, { bg: string; text: string; label: string }> = {
  DONE: { bg: "#0f7f2e", text: "#ffffff", label: "完成" },
  NOT_STARTED: { bg: "#7edc8a", text: "#102010", label: "未开始" },
  IN_PROGRESS: { bg: "#2ca24f", text: "#ffffff", label: "进行中" }
};

const quadrantStyleMap: Record<string, { bg: string; text: string; label: string }> = {
  IMPORTANT_NOT_URGENT: { bg: "#1d4ed8", text: "#ffffff", label: "重要不紧急" },
  URGENT_NOT_IMPORTANT: { bg: "#dc2626", text: "#ffffff", label: "紧急不重要" },
  URGENT_IMPORTANT: { bg: "#111827", text: "#ffffff", label: "紧急且重要" },
  NOT_URGENT_NOT_IMPORTANT: { bg: "#9ca3af", text: "#111827", label: "不重要不紧急" }
};

function ColorTag({ bg, text, label }: { bg: string; text: string; label: string }) {
  return (
    <Tag style={{ backgroundColor: bg, color: text, borderColor: bg, marginInlineEnd: 0 }}>
      {label}
    </Tag>
  );
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [activeView, setActiveView] = useState<ViewKey>("overview");
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [myTasks, setMyTasks] = useState<TaskItem[]>([]);
  const [links, setLinks] = useState<TaskLink[]>([]);
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editVisible, setEditVisible] = useState(false);
  /** 管理员左键长按节点约 0.5s 后，该 id 可拖动；拖动结束或点击空白处清除 */
  const [dragEnabledNodeId, setDragEnabledNodeId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [allRes, myRes, linkRes, userRes] = await Promise.all([
        api.get<TaskItem[]>("/tasks"),
        api.get<TaskItem[]>("/tasks/mine"),
        api.get<TaskLink[]>("/tasks/links/list"),
        api.get<TeamUser[]>("/users")
      ]);
      setAllTasks(allRes.data);
      setMyTasks(myRes.data);
      setLinks(linkRes.data);
      setUsers(userRes.data);
    } catch {
      message.error("加载数据失败，请检查后端服务");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getOwnerColor = (ownerId: number, fallback?: string) => {
    return users.find((u) => u.id === ownerId)?.color || fallback || "#4C8BF5";
  };

  const handleLongPressReady = useCallback(
    (nodeId: string) => {
      if (user?.role !== "ADMIN") return;
      setDragEnabledNodeId(nodeId);
    },
    [user?.role]
  );

  const handleNodeDragStop = useCallback(() => {
    setDragEnabledNodeId(null);
  }, []);

  const graphNodes = useMemo(() => {
    return allTasks.map((task, index) => {
      const fill = getOwnerColor(task.ownerId, task.ownerColor);
      return {
        id: String(task.id),
        type: "task" as const,
        position: { x: 150 + (index % 4) * 220, y: 80 + Math.floor(index / 4) * 140 },
        draggable: user?.role === "ADMIN" && dragEnabledNodeId === String(task.id),
        style: {
          borderRadius: "50%",
          width: 120,
          height: 120,
          background: fill,
          color: "#ffffff",
          border: `4px solid ${fill}`,
          userSelect: "none" as const
        },
        data: {
          taskTitle: `#${task.ownerTaskIndex ?? "?"} ${task.title}`,
          taskSummary: task.summary,
          onLongPressReady: handleLongPressReady
        }
      };
    });
  }, [allTasks, users, dragEnabledNodeId, user?.role, handleLongPressReady]);

  const edgeMap: Edge[] = links.map((l) => ({
    id: `${l.sourceId}-${l.targetId}`,
    source: String(l.sourceId),
    target: String(l.targetId),
    animated: true
  }));

  const handleConnect = async (params: { source?: string | null; target?: string | null }) => {
    if (!params.source || !params.target || !user || user.role !== "ADMIN") return;
    try {
      await api.post("/tasks/links", { sourceId: Number(params.source), targetId: Number(params.target) });
      message.success("任务依赖已创建");
      await fetchData();
    } catch (e: any) {
      message.error(e?.response?.data?.message || "连线失败");
    }
  };

  const createTask = async (values: any) => {
    try {
      const assistants =
        (values.assistantIds || []).map((id: number) => {
          const selected = users.find((u) => u.id === id);
          return { id, name: selected?.name || String(id) };
        }) || [];
      await api.post("/tasks", {
        title: values.title,
        summary: values.summary,
        ownerId: values.ownerId,
        assistants,
        startAt: values.range[0].toISOString(),
        endAt: values.range[1].toISOString(),
        quadrant: values.quadrant,
        status: values.status
      });
      message.success("任务已创建");
      form.resetFields();
      await fetchData();
    } catch (e: any) {
      message.error(e?.response?.data?.message || "创建失败，请检查字段格式");
    }
  };

  const deleteTask = async (id: number) => {
    try {
      await api.delete(`/tasks/${id}`);
      message.success("任务已删除");
      await fetchData();
    } catch {
      message.error("删除失败");
    }
  };

  const openEdit = (task: TaskItem) => {
    setEditingTask(task);
    setEditVisible(true);
    editForm.setFieldsValue({
      title: task.title,
      summary: task.summary,
      ownerId: task.ownerId,
      assistantIds: (task.assistants || []).map((a) => a.id),
      range: [dayjs(task.startAt), dayjs(task.endAt)],
      quadrant: task.quadrant,
      status: task.status
    });
  };

  const submitEdit = async () => {
    if (!editingTask) return;
    try {
      const values = await editForm.validateFields();
      const assistants =
        (values.assistantIds || []).map((id: number) => {
          const selected = users.find((u) => u.id === id);
          return { id, name: selected?.name || String(id) };
        }) || [];

      await api.put(`/tasks/${editingTask.id}`, {
        title: values.title,
        summary: values.summary,
        ownerId: values.ownerId,
        assistants,
        startAt: values.range[0].toISOString(),
        endAt: values.range[1].toISOString(),
        quadrant: values.quadrant,
        status: values.status
      });
      message.success("任务已更新");
      setEditVisible(false);
      setEditingTask(null);
      await fetchData();
    } catch (e: any) {
      message.error(e?.response?.data?.message || "更新失败，请检查字段");
    }
  };

  const menuItems = [
    { key: "overview", label: "个人任务总览" },
    { key: "calendar", label: "日历" },
    { key: "graph", label: "项目链接图" },
    ...(user?.role === "ADMIN" ? [{ key: "admin", label: "管理员任务管理" }] : [])
  ];

  const commonTaskColumns = [
    { title: "序号", width: 72, render: (_: unknown, r: TaskItem) => r.ownerTaskIndex ?? "—" },
    { title: "任务名", dataIndex: "title" },
    { title: "简介", dataIndex: "summary" },
    { title: "开始", render: (_: unknown, r: TaskItem) => dayjs(r.startAt).format("YYYY-MM-DD HH:mm") },
    { title: "结束", render: (_: unknown, r: TaskItem) => dayjs(r.endAt).format("YYYY-MM-DD HH:mm") },
    { title: "四象限", render: (_: unknown, r: TaskItem) => <ColorTag {...quadrantStyleMap[r.quadrant]} /> },
    { title: "状态", render: (_: unknown, r: TaskItem) => <ColorTag {...statusStyleMap[r.status]} /> }
  ];

  const renderCurrentView = () => {
    if (activeView === "overview") {
      return <Card title="个人任务总览（按时间排序）"><Table rowKey="id" dataSource={myTasks} pagination={false} columns={commonTaskColumns} /></Card>;
    }
    if (activeView === "calendar") {
      return (
        <Card title="日历视图（月/周/日）">
          <FullCalendar
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,dayGridWeek,dayGridDay" }}
            views={{
              dayGridWeek: { displayEventTime: false },
              dayGridDay: { displayEventTime: false }
            }}
            events={allTasks.map((t) => ({
              title: `${t.title} - ${t.ownerName}`,
              start: t.startAt,
              end: t.endAt,
              color: getOwnerColor(t.ownerId, t.ownerColor),
              extendedProps: {
                ownerTaskIndex: t.ownerTaskIndex,
                taskTitle: t.title,
                ownerName: t.ownerName
              }
            }))}
            eventContent={(arg) => {
              if (arg.view.type === "dayGridWeek" || arg.view.type === "dayGridDay") {
                const idx = arg.event.extendedProps.ownerTaskIndex as number | null | undefined;
                const taskTitle = (arg.event.extendedProps.taskTitle as string) || arg.event.title;
                return (
                  <div style={{ padding: "2px 4px", lineHeight: 1.25, overflow: "hidden" }}>
                    <strong>#{idx ?? "?"}</strong> {taskTitle}
                  </div>
                );
              }
              return null;
            }}
            height={680}
          />
        </Card>
      );
    }
    if (activeView === "graph") {
      return (
        <Card title="项目链接图（可拖动/可连线）">
          <div style={{ width: "100%", height: 600 }}>
            <ReactFlow
              nodes={graphNodes}
              nodeTypes={taskGraphNodeTypes}
              edges={edgeMap}
              onConnect={user?.role === "ADMIN" ? handleConnect : undefined}
              nodesConnectable={user?.role === "ADMIN"}
              nodesDraggable={user?.role === "ADMIN"}
              onNodeDragStop={handleNodeDragStop}
              onPaneClick={() => setDragEnabledNodeId(null)}
              fitView
            >
              <Controls />
              <Background />
            </ReactFlow>
          </div>
          <div style={{ marginTop: 8, color: "#666" }}>
            {user?.role === "ADMIN"
              ? "管理员：在节点上左键长按约 0.5 秒后可拖动该节点；松手拖动结束或点击空白处取消拖动状态。可连接节点创建有向依赖，系统会阻止环路（DAG）。"
              : "员工账号仅可查看链接图，不可创建依赖或修改布局。"}
          </div>
        </Card>
      );
    }
    return (
      <Card title="管理员任务管理（新增/编辑/删除）">
        <Form form={form} layout="vertical" onFinish={createTask}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(200px, 1fr))", gap: 12 }}>
            <Form.Item name="title" label="任务名称" rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item name="summary" label="任务简介" rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item name="ownerId" label="负责人" rules={[{ required: true }]}>
              <Select showSearch optionFilterProp="label" options={users.map((u) => ({ value: u.id, label: `${u.name} (${u.id})` }))} />
            </Form.Item>
            <Form.Item name="range" label="时间段" rules={[{ required: true }]}><DatePicker.RangePicker showTime style={{ width: "100%" }} /></Form.Item>
            <Form.Item name="quadrant" label="重要紧急度" rules={[{ required: true }]}>
              <Select options={Object.entries(quadrantStyleMap).map(([value, s]) => ({ value, label: s.label }))} />
            </Form.Item>
            <Form.Item name="status" label="完成状态" rules={[{ required: true }]}>
              <Select options={Object.entries(statusStyleMap).map(([value, s]) => ({ value, label: s.label }))} />
            </Form.Item>
            <Form.Item name="assistantIds" label="协助人（可多选）">
              <Select mode="multiple" showSearch optionFilterProp="label" options={users.map((u) => ({ value: u.id, label: `${u.name} (${u.id})` }))} />
            </Form.Item>
          </div>
          <Button type="primary" htmlType="submit">添加任务</Button>
        </Form>
        <Table
          rowKey="id"
          dataSource={allTasks}
          style={{ marginTop: 16 }}
          columns={[
            { title: "ID", dataIndex: "id" },
            { title: "负责人序号", width: 100, render: (_: unknown, r: TaskItem) => r.ownerTaskIndex ?? "—" },
            { title: "任务名", dataIndex: "title" },
            { title: "负责人", dataIndex: "ownerName" },
            { title: "四象限", render: (_: unknown, r: TaskItem) => <ColorTag {...quadrantStyleMap[r.quadrant]} /> },
            { title: "状态", render: (_: unknown, r: TaskItem) => <ColorTag {...statusStyleMap[r.status]} /> },
            {
              title: "操作",
              render: (_: unknown, r: TaskItem) => (
                <Space>
                  <Button size="small" onClick={() => openEdit(r)}>编辑</Button>
                  <Button danger size="small" onClick={() => deleteTask(r.id)}>删除</Button>
                </Space>
              )
            }
          ]}
        />
      </Card>
    );
  };

  return (
    <div style={{ padding: 20, minHeight: "calc(100vh - 40px)" }}>
      <Layout style={{ background: "#fff", border: "1px solid #f0f0f0", borderRadius: 10, minHeight: "calc(100vh - 40px)" }}>
        <Sider width={260} style={{ background: "#fafafa", borderRight: "1px solid #f0f0f0", padding: 14 }}>
          <Space direction="vertical" style={{ width: "100%" }} size={10}>
            <Tag color="processing" style={{ width: "100%", textAlign: "center" }}>当前账号: {user?.name} ({user?.id})</Tag>
            <Tag color={user?.role === "ADMIN" ? "gold" : "default"} style={{ width: "100%", textAlign: "center" }}>{user?.role}</Tag>
            <Button onClick={fetchData} loading={loading} block>刷新数据</Button>
            <Button danger onClick={logout} block>退出登录</Button>
          </Space>
          <div style={{ marginTop: 16 }}>
            <Menu mode="inline" selectedKeys={[activeView]} items={menuItems} onClick={(e) => setActiveView(e.key as ViewKey)} />
          </div>
        </Sider>
        <Content style={{ padding: 16 }}>{renderCurrentView()}</Content>
      </Layout>
      <Modal
        title={editingTask ? `编辑任务 #${editingTask.id}` : "编辑任务"}
        open={editVisible}
        onOk={submitEdit}
        onCancel={() => {
          setEditVisible(false);
          setEditingTask(null);
        }}
        okText="保存修改"
        cancelText="取消"
      >
        <Form form={editForm} layout="vertical">
          <Form.Item name="title" label="任务名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="summary" label="任务简介" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="ownerId" label="负责人" rules={[{ required: true }]}>
            <Select showSearch optionFilterProp="label" options={users.map((u) => ({ value: u.id, label: `${u.name} (${u.id})` }))} />
          </Form.Item>
          <Form.Item name="assistantIds" label="协助人（可多选）">
            <Select mode="multiple" showSearch optionFilterProp="label" options={users.map((u) => ({ value: u.id, label: `${u.name} (${u.id})` }))} />
          </Form.Item>
          <Form.Item name="range" label="时间段" rules={[{ required: true }]}><DatePicker.RangePicker showTime style={{ width: "100%" }} /></Form.Item>
          <Form.Item name="quadrant" label="重要紧急度" rules={[{ required: true }]}>
            <Select options={Object.entries(quadrantStyleMap).map(([value, s]) => ({ value, label: s.label }))} />
          </Form.Item>
          <Form.Item name="status" label="完成状态" rules={[{ required: true }]}>
            <Select options={Object.entries(statusStyleMap).map(([value, s]) => ({ value, label: s.label }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
