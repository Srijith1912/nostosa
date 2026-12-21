// client/src/services/authService.js

import axios from "axios";
import { API_TIMEOUT } from "./serverStatus";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}/api`
    : "/api",
  timeout: API_TIMEOUT,
});

API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

export const register = async (name, email, password) => {
  const response = await API.post("/auth/register", { name, email, password });
  return { token: response.data.token, user: response.data.user };
};

export const login = async (email, password) => {
  const response = await API.post("/auth/login", { email, password });
  return { token: response.data.token, user: response.data.user };
};

export const googleAuth = async (credential) => {
  const response = await API.post("/auth/google", { credential });
  return { token: response.data.token, user: response.data.user };
};

// After Google's full-page sign-in: swap the one-time code for a login
export const googleExchange = async (code) => {
  const response = await API.post("/auth/google/exchange", { code });
  return { token: response.data.token, user: response.data.user };
};

// Emails a reset link if the address has an account (the answer is the same either way)
export const forgotPassword = async (email) => {
  const response = await API.post("/auth/password/forgot", { email });
  return response.data;
};

// Sets a new password from a reset link; logs in
export const resetPassword = async (token, password) => {
  const response = await API.post("/auth/password/reset", { token, password });
  return { token: response.data.token, user: response.data.user };
};

export const getCurrentUser = async (token) => {
  const response = await API.get("/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.data.user;
};

export const updateProfile = async (updates) => {
  const response = await API.put("/auth/profile", updates);
  return response.data.user;
};

export const changePassword = async (currentPassword, newPassword) => {
  const response = await API.put("/auth/password", {
    currentPassword,
    newPassword,
  });
  return response.data;
};

export const changeEmail = async (currentPassword, newEmail) => {
  const response = await API.put("/auth/email", { currentPassword, newEmail });
  return response.data;
};

// A copy of everything Nostosa keeps about this account, as a JSON file
export const downloadMyData = async () => {
  const response = await API.get("/auth/me/export", { responseType: "blob" });
  return response.data;
};

// Deletes the account: { password } or, for a Google-only account, { email }
export const deleteAccount = async (confirm) => {
  const response = await API.delete("/auth/me", { data: confirm });
  return response.data;
};

export default API;
