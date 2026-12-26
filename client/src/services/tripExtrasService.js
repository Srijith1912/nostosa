import axios from "axios";
import { API_TIMEOUT } from "./serverStatus";

// Group trips, step 5 (server: controllers/tripExtrasController.js): the shared
// packing list and the album. Every call answers with the whole list as you
// now see it: { items, canAdd, max } or { photos, canAdd, max }.

const API = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ""}/api/trips`,
  timeout: API_TIMEOUT,
});
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const data = (p) => p.then((r) => r.data);

export const getPacking = (id) => data(API.get(`/${id}/packing`));
export const addPackItem = (id, text) => data(API.post(`/${id}/packing`, { text }));
export const claimPackItem = (id, pid) => data(API.post(`/${id}/packing/${pid}/claim`));
export const unclaimPackItem = (id, pid) => data(API.delete(`/${id}/packing/${pid}/claim`));
export const removePackItem = (id, pid) => data(API.delete(`/${id}/packing/${pid}`));

export const getAlbum = (id) => data(API.get(`/${id}/photos`));
// photos: [{ url, takenOn? }] (takenOn "YYYY-MM-DD" puts it on that day)
export const addAlbumPhotos = (id, photos) => data(API.post(`/${id}/photos`, { photos }));
export const addChatPhotoToAlbum = (id, message, url) => data(API.post(`/${id}/photos/from-chat`, { message, url }));
// day: 0-based, or null for "Not on a day"
export const moveAlbumPhoto = (id, pid, day) => data(API.patch(`/${id}/photos/${pid}`, { day }));
export const removeAlbumPhoto = (id, pid) => data(API.delete(`/${id}/photos/${pid}`));
