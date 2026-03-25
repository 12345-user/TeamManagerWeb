import { useCallback, useEffect, useState } from "react";
import { Button, Card, DatePicker, Form, Input, Layout, Menu, Modal, Popconfirm, Select, Space, Table, Tag, message } from "antd";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import dayjs from "dayjs";
import { api } from "../api/client";
import { TaskItem, TaskLink, TeamUser } from "../types/models";
import { useAuth } from "../store/auth";
import { ProjectTaskGraph } from "../components/ProjectTaskGraph";

type ViewKey = "overview" | "calendar" | "graph" | "admin";
const { Sider, Content } = Layout;

const statusStyleMap: Record<string, { bg: string; text: string; label: string }> = {
  DONE: { bg: "#374151", text: "#ffffff", label: "完成" },
  NOT_STARTED: { bg: "#d1d5db", text: "#111827", label: "未开始" },
  IN_PROGRESS: { bg: "#9ca3af", text: "#111827", label: "进行中" }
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
  const [deleteLinkModalOpen, setDeleteLinkModalOpen] = useState(false);
  const fetchData = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const getOwnerColor = useCallback(
    (ownerId: number, fallback?: string) => {
      return users.find((u) => u.id === ownerId)?.color || fallback || "#4C8BF5";
    },
    [users]
  );

  const handleGraphConnect = useCallback(
    async (sourceId: number, targetId: number) => {
      try {
        await api.post("/tasks/links", { sourceId, targetId });
        message.success("任务依赖已创建");
        await fetchData();
      } catch (e: any) {
        message.error(e?.response?.data?.message || "连线失败");
      }
    },
    [fetchData]
  );

  const persistGraphPosition = useCallback(
    async (taskId: number, pos: { x: number; y: number }) => {
      await api.patch(`/tasks/${taskId}/graph-position`, { graphPosX: pos.x, graphPosY: pos.y });
      await fetchData();
    },
    [fetchData]
  );

  /** 个人任务总览：仅更新本人负责的任务状态（员工与管理员均可） */
  const updateMyTaskStatus = useCallback(async (taskId: number, status: TaskItem["status"]) => {
    try {
      await api.patch(`/tasks/${taskId}/status`, { status });
      message.success("状态已更新");
      await fetchData();
    } catch (e: any) {
      message.error(e?.response?.data?.message || "更新状态失败");
    }
  }, [fetchData]);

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
        status: values.status,
        taskType: values.taskType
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

  const deleteTaskLinkById = useCallback(async (linkId: number) => {
    try {
      await api.delete(`/tasks/links/${linkId}`);
      message.success("依赖边已删除");
      await fetchData();
    } catch (e: any) {
      message.error(e?.response?.data?.message || "删除依赖边失败");
    }
  }, [fetchData]);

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
      status: task.status,
      taskType: task.taskType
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
        status: values.status,
        taskType: values.taskType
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

  const isAdmin = user?.role === "ADMIN";
  const myOwnedTaskIds = new Set(myTasks.map((t) => t.id));
  const calendarTasks = isAdmin ? allTasks : myTasks;
  const graphLinks = isAdmin
    ? links
    : links.filter((l) => myOwnedTaskIds.has(l.sourceId) || myOwnedTaskIds.has(l.targetId));
  const graphVisibleTaskIds = new Set<number>(myTasks.map((t) => t.id));
  if (!isAdmin) {
    graphLinks.forEach((l) => {
      graphVisibleTaskIds.add(l.sourceId);
      graphVisibleTaskIds.add(l.targetId);
    });
  }
  const graphTasks = isAdmin
    ? allTasks
    : allTasks.filter((t) => graphVisibleTaskIds.has(t.id));

  const commonTaskColumns = [
    { title: "任务名", dataIndex: "title" },
    { title: "简介", dataIndex: "summary" },
    { title: "开始", render: (_: unknown, r: TaskItem) => dayjs(r.startAt).format("YYYY-MM-DD HH:mm") },
    { title: "结束", render: (_: unknown, r: TaskItem) => dayjs(r.endAt).format("YYYY-MM-DD HH:mm") },
    { title: "四象限", render: (_: unknown, r: TaskItem) => <ColorTag {...quadrantStyleMap[r.quadrant]} /> },
    { title: "状态", render: (_: unknown, r: TaskItem) => <ColorTag {...statusStyleMap[r.status]} /> }
  ];

  const renderCurrentView = () => {
    if (activeView === "overview") {
      return (
        <Card title="个人任务总览（按时间排序）">
          <Table
            rowKey="id"
            dataSource={myTasks}
            pagination={false}
            columns={[
              ...commonTaskColumns.slice(0, 5),
              {
                title: "状态",
                width: 140,
                render: (_: unknown, r: TaskItem) => (
                  <Select
                    size="small"
                    value={r.status}
                    style={{ minWidth: 120 }}
                    options={Object.entries(statusStyleMap).map(([value, s]) => ({ value, label: s.label }))}
                    onChange={(v) => void updateMyTaskStatus(r.id, v as TaskItem["status"])}
                  />
                )
              }
            ]}
          />
        </Card>
      );
    }
    if (activeView === "calendar") {
      return (
        <Card title="日历视图（月/周/日）">
          <FullCalendar
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,dayGridWeek,dayGridDay" }}
            views={{
              dayGridMonth: { displayEventTime: false },
              dayGridWeek: { displayEventTime: false },
              dayGridDay: { displayEventTime: false }
            }}
            events={calendarTasks.map((t) => ({
              title: `${t.title} - ${t.ownerName}`,
              start: t.startAt,
              end: t.endAt,
              color: getOwnerColor(t.ownerId, t.ownerColor),
              borderColor: getOwnerColor(t.ownerId, t.ownerColor),
              extendedProps: {
                taskTitle: t.title,
                taskSummary: t.summary,
                ownerName: t.ownerName,
                ownerId: t.ownerId
              }
            }))}
            eventContent={(arg) => {
              const taskTitle = (arg.event.extendedProps.taskTitle as string) || arg.event.title || "";
              const taskSummary = String((arg.event.extendedProps.taskSummary as string) || "");
              const ownerName = String((arg.event.extendedProps.ownerName as string) || "");
              const ownerId = arg.event.extendedProps.ownerId as number | undefined;
              const tip = [taskTitle, ownerName && `负责人：${ownerName}（${ownerId}）`, taskSummary && `简介：${taskSummary}`]
                .filter(Boolean)
                .join("\n");

              if (arg.view.type === "dayGridMonth") {
                return (
                  <div
                    title={tip}
                    style={{
                      padding: "2px 4px",
                      lineHeight: 1.25,
                      fontSize: 12,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      fontWeight: 600
                    }}
                  >
                    {taskTitle}
                  </div>
                );
              }
              if (arg.view.type === "dayGridWeek" || arg.view.type === "dayGridDay") {
                return (
                  <div title={tip} style={{ padding: "2px 4px", lineHeight: 1.25, overflow: "hidden" }}>
                    <strong>负责人 {ownerId}</strong> {taskTitle}
                    {taskSummary ? (
                      <div style={{ fontSize: 11, opacity: 0.9, marginTop: 2 }}>{taskSummary}</div>
                    ) : null}
                  </div>
                );
              }
              return null;
            }}
            eventDidMount={(arg) => {
              if (arg.view.type === "dayGridMonth") {
                arg.el.style.borderWidth = "2px";
              }
            }}
            height={680}
          />
        </Card>
      );
    }
    if (activeView === "graph") {
      return (
        <Card title="项目链接图（可拖动/可连线）">
          <ProjectTaskGraph
            tasks={graphTasks}
            links={graphLinks}
            isAdmin={isAdmin}
            getOwnerColor={getOwnerColor}
            onConnectLink={isAdmin ? handleGraphConnect : undefined}
            onPersistGraphPosition={isAdmin ? persistGraphPosition : undefined}
          />
          <div style={{ marginTop: 8, color: "#666" }}>
            {user?.role === "ADMIN"
              ? "管理员：左键单击节点进入跟随模式，节点随鼠标移动，出入边实时贴合；再次单击同一节点或单击空白处将位置写入数据库并退出。单击另一节点会先保存上一节点再跟随新节点。从圆点拖线可建依赖（防环）。跟随模式下左键拖画布平移关闭，可用控制条或滚轮缩放。"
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
            <Form.Item name="taskType" label="类型" initialValue="PROJECT" rules={[{ required: true }]}>
              <Select
                options={[
                  { value: "PROJECT", label: "项目" },
                  { value: "MILESTONE", label: "阶段性成果" }
                ]}
              />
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
            { title: "ID", dataIndex: "id", width: 72 },
            { title: "任务名", dataIndex: "title" },
            { title: "负责人ID", dataIndex: "ownerId", width: 96 },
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
            {user?.role === "ADMIN" ? (
              <Button block danger type="default" onClick={() => setDeleteLinkModalOpen(true)}>
                删除依赖连线
              </Button>
            ) : null}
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
          <Form.Item name="taskType" label="类型" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "PROJECT", label: "项目" },
                { value: "MILESTONE", label: "阶段性成果" }
              ]}
            />
          </Form.Item>
          <Form.Item name="status" label="完成状态" rules={[{ required: true }]}>
            <Select options={Object.entries(statusStyleMap).map(([value, s]) => ({ value, label: s.label }))} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title="删除任务依赖边"
        open={deleteLinkModalOpen}
        onCancel={() => setDeleteLinkModalOpen(false)}
        footer={null}
        width={700}
        destroyOnHidden
      >
        <Table
          rowKey="id"
          size="small"
          pagination={links.length > 10 ? { pageSize: 10 } : false}
          dataSource={links}
          locale={{ emptyText: "当前无依赖边" }}
          columns={[
            { title: "边ID", dataIndex: "id", width: 72 },
            {
              title: "源 → 目标（依赖方向）",
              render: (_: unknown, l: TaskLink) => {
                const s = allTasks.find((x) => x.id === l.sourceId);
                const t = allTasks.find((x) => x.id === l.targetId);
                const left = s ? `${s.title} (#${l.sourceId})` : `#${l.sourceId}`;
                const right = t ? `${t.title} (#${l.targetId})` : `#${l.targetId}`;
                return (
                  <span>
                    {left} <strong style={{ marginInline: 6 }}>→</strong> {right}
                  </span>
                );
              }
            },
            {
              title: "操作",
              width: 100,
              render: (_: unknown, l: TaskLink) => (
                <Popconfirm
                  title="确定删除该依赖边？"
                  description="删除后链接图中将不再显示此连线。"
                  onConfirm={() => void deleteTaskLinkById(l.id)}
                  okText="删除"
                  okButtonProps={{ danger: true }}
                  cancelText="取消"
                >
                  <Button danger type="link" size="small">
                    删除
                  </Button>
                </Popconfirm>
              )
            }
          ]}
        />
      </Modal>
    </div>
  );
}
