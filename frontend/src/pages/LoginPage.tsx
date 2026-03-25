import { Button, Card, Form, Input, InputNumber, message } from "antd";
import { api } from "../api/client";
import { useAuth } from "../store/auth";

export default function LoginPage() {
  const { login } = useAuth();

  const onFinish = async (values: { id: number; password: string }) => {
    try {
      const { data } = await api.post("/auth/login", values);
      // 后端返回的 user.id 在 DB 中是 int，这里统一转换成字符串，避免前端 int/string 混用
      login(data.token, { ...data.user, id: String(data.user.id) });
      message.success("登录成功");
    } catch {
      message.error("登录失败，请检查账号和密码");
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f5f7fb" }}>
      <Card title="团队管理系统登录" style={{ width: 360 }}>
        <Form layout="vertical" onFinish={onFinish}>
          <Form.Item label="员工/管理员 ID" name="id" rules={[{ required: true }]}>
            <InputNumber style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="密码" name="password" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" block>
            登录
          </Button>
        </Form>
      </Card>
    </div>
  );
}
