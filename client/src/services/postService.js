import axios from "axios";

const BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/posts`
  : "/api/posts";

const getAuthHeader = () => {
  const token = localStorage.getItem("token");
  return { Authorization: `Bearer ${token}` };
};

// post: { caption, destinationTag, images: [url], tripId }
export const createPost = async (post) => {
  const { data } = await axios.post(
    BASE,
    post,
    { headers: getAuthHeader() },
  );
  return data.post;
};

export const getPosts = async () => {
  const { data } = await axios.get(BASE, {
    headers: getAuthHeader(),
  });
  return data.posts;
};

// `archived: true` is only honoured for your own posts (server-enforced).
export const getPostsByUser = async (userId, { archived = false } = {}) => {
  const { data } = await axios.get(`${BASE}/user/${userId}`, {
    params: archived ? { archived: "true" } : undefined,
    headers: getAuthHeader(),
  });
  return data.posts;
};

// Only the fields you pass change. tripId: null takes the trip off.
export const editPost = async (postId, updates) => {
  const { data } = await axios.patch(
    `${BASE}/${postId}`,
    updates,
    { headers: getAuthHeader() },
  );
  return data.post;
};

export const deletePost = async (postId) => {
  const { data } = await axios.delete(`${BASE}/${postId}`, {
    headers: getAuthHeader(),
  });
  return data;
};

export const toggleArchivePost = async (postId) => {
  const { data } = await axios.post(
    `${BASE}/${postId}/archive`,
    {},
    { headers: getAuthHeader() },
  );
  return data;
};

export const likePost = async (postId) => {
  const { data } = await axios.post(
    `${BASE}/${postId}/like`,
    {},
    { headers: getAuthHeader() },
  );
  return data;
};

export const addComment = async (postId, text) => {
  const { data } = await axios.post(
    `${BASE}/${postId}/comment`,
    { text },
    { headers: getAuthHeader() },
  );
  return data.comment;
};

export const getComments = async (postId) => {
  const { data } = await axios.get(`${BASE}/${postId}/comments`, {
    headers: getAuthHeader(),
  });
  return data.comments;
};

export const deleteComment = async (postId, commentId) => {
  const { data } = await axios.delete(
    `${BASE}/${postId}/comment/${commentId}`,
    { headers: getAuthHeader() },
  );
  return data;
};

export const toggleCommentLike = async (postId, commentId) => {
  const { data } = await axios.post(
    `${BASE}/${postId}/comment/${commentId}/like`,
    {},
    { headers: getAuthHeader() },
  );
  return data;
};

export const toggleSavePost = async (postId) => {
  const { data } = await axios.post(
    `${BASE}/${postId}/save`,
    {},
    { headers: getAuthHeader() },
  );
  return data;
};

export const getSavedPosts = async () => {
  const { data } = await axios.get(`${BASE}/saved/me`, {
    headers: getAuthHeader(),
  });
  return data.posts;
};
