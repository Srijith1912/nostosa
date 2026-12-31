import axios from "axios";
import { API_TIMEOUT } from "./serverStatus";

// Stories (server: controllers/storyController.js)

const API = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ""}/api/stories`,
  timeout: API_TIMEOUT,
});
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// [{ user, mine, stories: [{ id, photo, caption, at, seen, viewCount? }], allSeen }]
export const storyRow = () => API.get("/").then((r) => r.data.row);
export const addStory = (photo, caption) => API.post("/", { photo, caption }).then((r) => r.data.story);
export const viewStory = (id) => API.post(`/${id}/view`).then((r) => r.data);
export const storyViewers = (id) => API.get(`/${id}/viewers`).then((r) => r.data.viewers);
export const replyToStory = (id, text) => API.post(`/${id}/reply`, { text }).then((r) => r.data);
export const deleteStory = (id) => API.delete(`/${id}`).then((r) => r.data);
