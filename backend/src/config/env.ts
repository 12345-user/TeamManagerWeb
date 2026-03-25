import dotenv from "dotenv";
import path from "path";

// 宝塔/进程管理器在启动时的工作目录可能不同，导致默认 dotenv 寻址不到 `.env`。
// 这里显式从后端目录加载，避免虚拟机/本机路径差异造成数据库与鉴权异常。
dotenv.config({ path: path.resolve(__dirname, "..", "..", ".env") });

export const env = {
  PORT: Number(process.env.PORT || 4000),
  DATABASE_URL: process.env.DATABASE_URL || "file:./dev.db",
  JWT_SECRET: process.env.JWT_SECRET || "dev-only-secret"
};
