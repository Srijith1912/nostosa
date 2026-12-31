import axios from "axios";
import { API_TIMEOUT } from "./serverStatus";

// Direct messages (server: controllers/dmController.js). A direct chat is a
// two-person group underneath: its page is /groups/:id and its messages go
// through groupService's chat calls.

const API = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ""}/api/dms`,
  timeout: API_TIMEOUT,
});
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// The chat's id (made the first time)
export const startChat = (userId) => API.post("/", { userId }).then((r) => r.data.id);
// A request: into your chats, or turned down (gone for both)
export const acceptChat = (id) => API.post(`/${id}/accept`).then((r) => r.data);
export const declineChat = (id) => API.delete(`/${id}`).then((r) => r.data);
