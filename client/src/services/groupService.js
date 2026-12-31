import axios from "axios";
import { API_TIMEOUT } from "./serverStatus";

// Groups (server: controllers/groupController.js). Calls that change a group
// answer with the group as you now see it: { group } (or { deleted: true }).

const API = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ""}/api/groups`,
  timeout: API_TIMEOUT,
});
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const data = (p) => p.then((r) => r.data);

// { groups, invites }: the groups you are in, and invites waiting for you
export const myGroups = () => data(API.get("/mine"));
export const findGroups = (q = "") => data(API.get("/find", { params: { q } })).then((d) => d.groups);
export const groupByLink = (code) => data(API.get(`/link/${encodeURIComponent(code)}`)).then((d) => d.group);
export const getGroup = (id, code) => data(API.get(`/${id}`, { params: code ? { code } : {} })).then((d) => d.group);

export const createGroup = (fields) => data(API.post("/", fields));
export const updateGroup = (id, fields) => data(API.patch(`/${id}`, fields));
export const joinGroup = (id, code) => data(API.post(`/${id}/join`, code ? { code } : {}));
export const cancelRequest = (id) => data(API.delete(`/${id}/join`));
export const leaveGroup = (id) => data(API.post(`/${id}/leave`));
export const newInviteLink = (id) => data(API.post(`/${id}/link`));

export const invite = (id, userId) => data(API.post(`/${id}/invites`, { userId }));
export const cancelInvite = (id, userId) => data(API.delete(`/${id}/invites/${userId}`));
export const answerInvite = (id, accept) => data(API.post(`/${id}/invites/respond`, { accept }));
export const answerRequest = (id, userId, accept) => data(API.post(`/${id}/requests/${userId}`, { accept }));

export const setRole = (id, userId, role) => data(API.patch(`/${id}/members/${userId}`, { role }));
export const removeMember = (id, userId) => data(API.delete(`/${id}/members/${userId}`));

export const startDeleteVote = (id) => data(API.post(`/${id}/delete-vote`));
export const cancelDeleteVote = (id) => data(API.delete(`/${id}/delete-vote`));
export const vote = (id, yes) => data(API.post(`/${id}/delete-vote/ballot`, { yes }));
// Once the vote passed, the leader deletes the group: { deleted: true }
export const confirmDelete = (id) => data(API.post(`/${id}/delete-vote/confirm`));

// Linked trips. linkTrip answers with { group, outcome: "linked" | "requested" }.
export const linkTrip = (id, tripId) => data(API.post(`/${id}/trips`, { tripId }));
export const decideLink = (id, tripId, accept) => data(API.post(`/${id}/trips/${tripId}/decide`, { accept }));
export const cancelLinkRequest = (id, tripId) => data(API.delete(`/${id}/trips/${tripId}/request`));
export const unlinkTrip = (id, tripId) => data(API.delete(`/${id}/trips/${tripId}`));

// The chat. listMessages(id) → { messages (oldest first), more };
// { before: messageId } for earlier ones, { after: messageId } for new ones.
export const listMessages = (id, params = {}) => data(API.get(`/${id}/messages`, { params }));
// message: { text?, photos?, replyTo?, share?: { kind: "trip" | "day" | "stop", trip, day?, stop? } }
export const sendMessage = (id, message) => data(API.post(`/${id}/messages`, message)).then((d) => d.message);
// who: "everyone" (yours, or anyone's for a leader) answers with the message
// as it is now; "me" hides it on your side and answers { hidden: true }
export const deleteMessage = (id, mid, who = "everyone") => data(API.delete(`/${id}/messages/${mid}`, { params: { for: who } }));
export const removePhoto = (id, mid, url) => data(API.delete(`/${id}/messages/${mid}/photos`, { data: { url } })).then((d) => d.message);

// The address an invite link opens
export const inviteUrl = (code) => `${window.location.origin}/g/${code}`;

// Costs. Amounts go up in ordinary numbers ("12.50") and come back in minor
// units (1250). listCosts(id, trip?) → { trips, costs, payments, balances,
// people, members }; leave trip out for all of the group's trips.
export const listCurrencies = () => data(API.get("/currencies")).then((d) => d.currencies);
export const listCosts = (id, trip) => data(API.get(`/${id}/costs`, { params: trip ? { trip } : {} }));
// cost: { trip, title, amount, currency, date, paidBy, mode: "shares" | "exact", people: [{ user, share? , exact? }] }
export const addCost = (id, cost) => data(API.post(`/${id}/costs`, cost)).then((d) => d.cost);
export const updateCost = (id, cid, cost) => data(API.put(`/${id}/costs/${cid}`, cost)).then((d) => d.cost);
export const deleteCost = (id, cid) => data(API.delete(`/${id}/costs/${cid}`));
// payment: { from, to, amount, currency, trip? }
export const markPaid = (id, payment) => data(API.post(`/${id}/payments`, payment));
export const undoPaid = (id, pid) => data(API.delete(`/${id}/payments/${pid}`));
// A trip's money, before its first cost (its maker or a leader)
export const setTripCurrency = (id, tripId, currency) => data(API.put(`/${id}/trips/${tripId}/currency`, { currency }));

// Share my location (server: controllers/locationController.js)
export const shareLocation = (id, point) => data(API.put(`/${id}/location`, point));
export const stopLocation = (id) => data(API.delete(`/${id}/location`));
// Your own view of a chat: archive it, or clear its messages for you (Delete chat, for a direct one)
export const archiveChat = (id, archived) => data(API.post(`/${id}/archive`, { archived }));
export const clearChat = (id) => data(API.post(`/${id}/clear`));
export const listLocations = (id) => data(API.get(`/${id}/locations`)).then((d) => d.locations);
