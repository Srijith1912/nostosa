import axios from "axios";
import { API_TIMEOUT } from "./serverStatus";

// The bell (server: controllers/notificationController.js)

const API = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ""}/api/notifications`,
  timeout: API_TIMEOUT,
});
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const unreadCount = () => API.get("/count", { timeout: 20_000 }).then((r) => r.data.unread || 0);
export const listNotifications = (before) => API.get("/", { params: before ? { before } : {} }).then((r) => r.data);
export const markRead = (ids) => API.post("/read", ids ? { ids } : {}).then((r) => r.data.unread || 0);
