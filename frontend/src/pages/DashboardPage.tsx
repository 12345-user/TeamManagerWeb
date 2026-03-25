import { useEffect, useMemo, useState } from "react";
import { Button, Card, Col, DatePicker, Form, Input, Modal, Row, Select, Space, Table, Tag, Tooltip, message } from "antd";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import ReactFlow, { Background, Controls, Edge, Node } from "reactflow";
import "reactflow/dist/style.css";
import dayjs from "dayjs";
import { api } from "../api/client";
import { TaskItem, TaskLink, TeamUser } from "../types/models";
import { useAuth } from "../store/auth";

const statusColorMap: Record<string, string> = {
  DONE: "#0f7f2e",
  NOT_STARTED: "#7edc8a",
  IN_PROGRESS: "#2ca24f"
};

const quadrantColorMap: Record<string, string> = {
  IMPORTANT_NOT_URGENT: "blue",
  URGENT_NOT_IMPORTANT: "red",
  URGENT_IMPORTANT: "black",
  NOT_URGENT_NOT_IMPORTANT: "default"
};

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [myTasks, setMyTasks] = useState<TaskItem[]>([]);
  const [links, setLinks] = useState<TaskLink[]>([]);
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editVisible, setEditVisible] = useState(false);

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

  const nodeMap = useMemo(() => {
    const nodes: Node[] = allTasks.map((task, index) => ({
      id: String(task.id),
      position: { x: 150 + (index % 4) * 220, y: 80 + Math.floor(index / 4) * 140 },
      style: {
        borderRadius: "50%",
        width: 120,
        height: 120,
        background: "#fff",
        border: `4px solid ${task.ownerColor || "#4C8BF5"}`
      },
      data: { label: `${task.title}` }
    }));
    return nodes;
  }, [allTasks]);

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

  return (
    <div style={{ padding: 20 }}>
      <Space style={{ marginBottom: 16 }}>
        <Tag color="processing">当前账号: {user?.name} ({user?.id})</Tag>
        <Tag color={user?.role === "ADMIN" ? "gold" : "default"}>{user?.role}</Tag>
        <Button onClick={fetchData} loading={loading}>刷新</Button>
        <Button danger onClick={logout}>退出登录</Button>
      </Space>

      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card title="1) 个人任务总览（按时间排序）">
            <Table
              rowKey="id"
              dataSource={myTasks}
              pagination={false}
              columns={[
                { title: "任务名", dataIndex: "title" },
                { title: "简介", dataIndex: "summary" },
                { title: "开始", render: (_, r) => dayjs(r.startAt).format("YYYY-MM-DD HH:mm") },
                { title: "结束", render: (_, r) => dayjs(r.endAt).format("YYYY-MM-DD HH:mm") },
                { title: "四象限", render: (_, r) => <Tag color={quadrantColorMap[r.quadrant]}>{r.quadrant}</Tag> },
                {
                  title: "状态",
                  render: (_, r) => <Tag color={statusColorMap[r.status]}>{r.status}</Tag>
                }
              ]}
            />
          </Card>
        </Col>

        <Col span={24}>
          <Card title="2) 日历视图（月/周/日）">
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,timeGridDay" }}
              events={allTasks.map((t) => ({
                title: `${t.title} - ${t.ownerName}`,
                start: t.startAt,
                end: t.endAt,
                color: t.ownerColor || "#888"
              }))}
              height={650}
            />
          </Card>
        </Col>

        <Col span={24}>
          <Card title="3) 项目链接图（可拖动/可连线）">
            <div style={{ width: "100%", height: 500 }}>
              <ReactFlow
                nodes={nodeMap.map((node) => {
                  const task = allTasks.find((t) => String(t.id) === node.id);
                  return {
                    ...node,
                    data: {
                      label: (
                        <Tooltip title={task?.summary || "暂无简介"}>
                          <div style={{ textAlign: "center", whiteSpace: "pre-wrap", padding: 8 }}>{task?.title}</div>
                        </Tooltip>
                      )
                    }
                  };
                })}
                edges={edgeMap}
                onConnect={handleConnect}
                fitView
              >
                <Controls />
                <Background />
              </ReactFlow>
            </div>
            <div style={{ marginTop: 8, color: "#666" }}>
              说明：拖动节点可调整布局；管理员可左键从一个节点拖到另一个节点创建有向依赖。系统会自动阻止形成环路（DAG）。
            </div>
          </Card>
        </Col>

        {user?.role === "ADMIN" && (
          <Col span={24}>
            <Card title="4) 管理员任务管理（新增/编辑/删除）">
              <Form form={form} layout="vertical" onFinish={createTask}>
                <Row gutter={12}>
                  <Col span={6}><Form.Item name="title" label="任务名称" rules={[{ required: true }]}><Input /></Form.Item></Col>
                  <Col span={6}><Form.Item name="summary" label="任务简介" rules={[{ required: true }]}><Input /></Form.Item></Col>
                  <Col span={8}>
                    <Form.Item name="ownerId" label="负责人" rules={[{ required: true }]}>
                      <Select
                        showSearch
                        optionFilterProp="label"
                        options={users.map((u) => ({
                          value: u.id,
                          label: `${u.name} (${u.id})`,
                          title: u.color
                        }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={4}>
                    <Form.Item name="range" label="时间段" rules={[{ required: true }]}>
                      <DatePicker.RangePicker showTime style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                </Row>
                <Row gutter={12}>
                  <Col span={8}>
                    <Form.Item name="quadrant" label="重要紧急度" rules={[{ required: true }]}>
                      <Select
                        options={[
                          { value: "IMPORTANT_NOT_URGENT", label: "重要不紧急（蓝）" },
                          { value: "URGENT_NOT_IMPORTANT", label: "紧急不重要（红）" },
                          { value: "URGENT_IMPORTANT", label: "紧急且重要（黑）" },
                          { value: "NOT_URGENT_NOT_IMPORTANT", label: "不重要不紧急（灰）" }
                        ]}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name="status" label="完成状态" rules={[{ required: true }]}>
                      <Select
                        options={[
                          { value: "DONE", label: "完成（深绿）" },
                          { value: "NOT_STARTED", label: "未开始（浅绿）" },
                          { value: "IN_PROGRESS", label: "进行中（普通绿）" }
                        ]}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name="assistantIds" label="协助人（可多选）">
                      <Select
                        mode="multiple"
                        showSearch
                        optionFilterProp="label"
                        options={users.map((u) => ({
                          value: u.id,
                          label: `${u.name} (${u.id})`
                        }))}
                      />
                    </Form.Item>
                  </Col>
                </Row>
                <Button type="primary" htmlType="submit">添加任务</Button>
              </Form>

              <Table
                rowKey="id"
                dataSource={allTasks}
                style={{ marginTop: 16 }}
                columns={[
                  { title: "ID", dataIndex: "id" },
                  { title: "任务名", dataIndex: "title" },
                  { title: "负责人", dataIndex: "ownerName" },
                  {
                    title: "操作",
                    render: (_, r) => (
                      <Space>
                        <Button size="small" onClick={() => openEdit(r)}>
                          编辑
                        </Button>
                        <Button danger size="small" onClick={() => deleteTask(r.id)}>
                          删除
                        </Button>
                      </Space>
                    )
                  }
                ]}
              />
            </Card>
          </Col>
        )}
      </Row>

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
          <Form.Item name="title" label="任务名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="summary" label="任务简介" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="ownerId" label="负责人" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={users.map((u) => ({ value: u.id, label: `${u.name} (${u.id})` }))}
            />
          </Form.Item>
          <Form.Item name="assistantIds" label="协助人（可多选）">
            <Select
              mode="multiple"
              showSearch
              optionFilterProp="label"
              options={users.map((u) => ({ value: u.id, label: `${u.name} (${u.id})` }))}
            />
          </Form.Item>
          <Form.Item name="range" label="时间段" rules={[{ required: true }]}>
            <DatePicker.RangePicker showTime style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="quadrant" label="重要紧急度" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "IMPORTANT_NOT_URGENT", label: "重要不紧急（蓝）" },
                { value: "URGENT_NOT_IMPORTANT", label: "紧急不重要（红）" },
                { value: "URGENT_IMPORTANT", label: "紧急且重要（黑）" },
                { value: "NOT_URGENT_NOT_IMPORTANT", label: "不重要不紧急（灰）" }
              ]}
            />
          </Form.Item>
          <Form.Item name="status" label="完成状态" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "DONE", label: "完成（深绿）" },
                { value: "NOT_STARTED", label: "未开始（浅绿）" },
                { value: "IN_PROGRESS", label: "进行中（普通绿）" }
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
