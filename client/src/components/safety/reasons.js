// The reasons a report can give. The server's list is REASONS in models/Report.js.
export const REASONS = [
  ["spam", "Spam or ads"],
  ["harass", "Bullying or harassment"],
  ["hate", "Hate speech or symbols"],
  ["sexual", "Nudity or sexual content"],
  ["violence", "Violence or threats"],
  ["scam", "A scam or fraud"],
  ["other", "Something else"],
];
export const reasonLabel = (id) => REASONS.find(([r]) => r === id)?.[1] || "Something else";

const WHAT = { post: "post", comment: "comment", user: "account", message: "message", group: "group" };
export const whatOf = (kind) => WHAT[kind] || "thing";
