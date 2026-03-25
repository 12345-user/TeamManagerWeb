import axios from "axios";

// 开发环境从 .env 读取；生产环境一律走相对 "/api"
// 避免在宝塔/虚拟机场景下把 `http://localhost:4000` 写进前端 dist，导致 API 指向错误地址。
const API_BASE = import.meta.env.PROD ? "/api" : import.meta.env.VITE_API_BASE || "http://localhost:4000/api";

export const api = axios.create({
  baseURL: API_BASE
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
