import axios from "axios";

// Report and block. Reports go to the admin's Reports page; blocking hides
// both people's posts, comments and chat messages from each other.
const API = import.meta.env.VITE_API_URL || "";
const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

// kind: post | comment | user | message | group. parent: the post, for a comment.
// Answers { hidden } (the post hid itself after enough reports) or { already }.
export const report = async ({ kind, id, parent, reason, note }) => {
  const { data } = await axios.post(`${API}/api/reports`, { kind, id, parent, reason, note }, auth());
  return data;
};

export const blockUser = async (id) => (await axios.post(`${API}/api/users/${id}/block`, {}, auth())).data;
export const unblockUser = async (id) => (await axios.delete(`${API}/api/users/${id}/block`, auth())).data;
export const getBlocked = async () => (await axios.get(`${API}/api/users/me/blocked`, auth())).data.users;

// The admin only. tab: waiting | hidden | done
export const listReports = async (tab) => (await axios.get(`${API}/api/reports`, { ...auth(), params: { tab } })).data;
export const decideReport = async ({ kind, target, action }) => (await axios.post(`${API}/api/reports/decide`, { kind, target, action }, auth())).data;

// Tell every list on the page that someone was blocked, so their things go at once
export const announceBlock = (userId) => window.dispatchEvent(new CustomEvent("nostosa:blocked", { detail: String(userId) }));
