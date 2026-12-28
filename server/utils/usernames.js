const crypto = require("crypto");
const User = require("../models/User");

// Usernames: the @tag people find and invite each other by. 3–15 characters
// (it was 20 until Dec 2026: a longer one already taken can be kept),
// lower-case letters, numbers, dots and underscores; it starts and ends with a
// letter or number and never has two dots in a row. Stored lower-case, so
// "Asha.V" and "asha.v" are the same name.

const RESERVED = new Set([
  "admin", "administrator", "nostosa", "support", "help", "me", "you", "root",
  "system", "staff", "team", "official", "moderator", "mod", "groups", "group",
  "settings", "login", "signup", "explore", "feed", "trips", "planner", "null", "undefined",
]);

const MAX = 15;
const PATTERN = /^[a-z0-9](?:[a-z0-9._]{1,18})[a-z0-9]$/;

// What's wrong with a username, in words, or "" when it's fine (taken or not
// is checked separately).
// current: the account's own username, which may keep the old length.
function usernameProblem(raw, current = "") {
  const name = String(raw || "").trim().toLowerCase();
  if (name.length < 3) return "Use at least 3 characters.";
  if (name.length > (name === current ? 20 : MAX)) return `Use ${MAX} characters or fewer.`;
  if (!/^[a-z0-9._]+$/.test(name)) return "Use only letters, numbers, dots and underscores.";
  if (!PATTERN.test(name)) return "Start and end with a letter or a number.";
  if (name.includes("..")) return "Don't put two dots in a row.";
  if (RESERVED.has(name)) return "That one is reserved. Try another.";
  return "";
}

const normalise = (raw) => String(raw || "").trim().replace(/^@/, "").toLowerCase();

// A readable base from a name or an email: "Asha Verma" → "asha.verma"
function baseFrom(name, email) {
  const clean = (s) =>
    String(s || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "")
      .replace(/\.{2,}/g, ".");
  let base = clean(name) || clean(String(email || "").split("@")[0]) || "voyager";
  base = base.slice(0, 10).replace(/\.+$/g, ""); // room for up to 5 digits
  if (base.length < 3) base = `${base}.voyager`.replace(/^\./, "");
  if (RESERVED.has(base)) base = `${base}.voyager`;
  return base;
}

// A free username for a new or older account. Tries the plain base first,
// then the base with a few random digits.
async function makeUsername(name, email) {
  const base = baseFrom(name, email);
  const tries = [base];
  for (let i = 0; i < 8; i++) tries.push(`${base}${crypto.randomInt(10, i < 4 ? 1000 : 100000)}`);
  for (const candidate of tries) {
    if (usernameProblem(candidate)) continue;
    if (!(await User.exists({ username: candidate }))) return candidate;
  }
  return `voyager${crypto.randomInt(100000, 10000000)}`;
}

// Gives the account a username if it has none yet (accounts from before
// usernames existed). Returns the username.
async function ensureUsername(user) {
  if (user.username) return user.username;
  for (let attempt = 0; attempt < 3; attempt++) {
    const username = await makeUsername(user.name, user.email);
    try {
      await User.updateOne({ _id: user._id, username: { $in: [null, ""] } }, { $set: { username } });
      const fresh = await User.findById(user._id).select("username").lean();
      user.username = fresh?.username || username;
      return user.username;
    } catch (err) {
      if (err.code !== 11000) throw err; // someone took it in between: try another
    }
  }
  return user.username || "";
}

// Once at start-up: every account gets a username, so everyone can be found.
async function backfillUsernames() {
  const missing = await User.find({ $or: [{ username: { $exists: false } }, { username: null }, { username: "" }] })
    .select("name email username")
    .limit(5000);
  for (const user of missing) {
    try {
      await ensureUsername(user);
    } catch (err) {
      console.error("Username backfill:", err.message);
    }
  }
  if (missing.length) console.log(`Gave ${missing.length} account(s) a username`);
}

module.exports = { usernameProblem, normalise, makeUsername, ensureUsername, backfillUsernames };
