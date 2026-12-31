import axios from "axios";

const BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api/users`
  : "/api/users";

const getAuthHeader = () => {
  const token = localStorage.getItem("token");
  return { Authorization: `Bearer ${token}` };
};

export const getUserProfile = async (userId) => {
  const { data } = await axios.get(`${BASE}/${userId}`, {
    headers: getAuthHeader(),
  });
  return data.profile;
};

// Without itineraries or notes. All of them on your own profile; on someone
// else's, the ones they chose to show. phase: "someday" | "ahead" | "past"
export const getUserTrips = async (userId) => {
  const { data } = await axios.get(`${BASE}/${userId}/trips`, {
    headers: getAuthHeader(),
  });
  return data.trips;
};

export const toggleFollow = async (userId) => {
  const { data } = await axios.post(
    `${BASE}/${userId}/follow`,
    {},
    { headers: getAuthHeader() },
  );
  return data;
};

// Take someone off your own followers: { removed, followerCount }
export const removeFollower = async (userId) => {
  const { data } = await axios.delete(`${BASE}/me/followers/${userId}`, { headers: getAuthHeader() });
  return data;
};

export const getFollowers = async (userId) => {
  const { data } = await axios.get(`${BASE}/${userId}/followers`, {
    headers: getAuthHeader(),
  });
  return data.users;
};

export const getFollowing = async (userId) => {
  const { data } = await axios.get(`${BASE}/${userId}/following`, {
    headers: getAuthHeader(),
  });
  return data.users;
};

// [{ id, name, profilePicture, sharedInterests }], people you don't follow yet
export const getSuggestedUsers = async () => {
  const { data } = await axios.get(`${BASE}/me/suggested`, {
    headers: getAuthHeader(),
  });
  return data.users;
};

export const getFollowingFeed = async () => {
  const { data } = await axios.get(`${BASE}/me/feed`, {
    headers: getAuthHeader(),
  });
  return data.posts;
};

// People to invite: [{ id, name, username, profilePicture }]
export const searchUsers = async (q) => {
  const { data } = await axios.get(`${BASE}/search`, { params: { q }, headers: getAuthHeader() });
  return data.users;
};

// { available, message }
export const checkUsername = async (u) => {
  const { data } = await axios.get(`${BASE}/username-check`, { params: { u }, headers: getAuthHeader() });
  return data;
};

// A private profile: on or off. Off lets in everyone who was waiting.
export const setPrivacy = async (isPrivate) => {
  const { data } = await axios.put(`${BASE}/me/privacy`, { isPrivate }, { headers: getAuthHeader() });
  return data;
};

// [{ id, name, username, profilePicture }] asking to follow you
export const getFollowRequests = async () => {
  const { data } = await axios.get(`${BASE}/me/requests`, { headers: getAuthHeader() });
  return data.users;
};

export const answerFollowRequest = async (userId, accept) => {
  const { data } = await axios.post(`${BASE}/me/requests/${userId}`, { accept }, { headers: getAuthHeader() });
  return data;
};
