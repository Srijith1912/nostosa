// server/controllers/authController.js

const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { emailReady, sendEmail } = require("../utils/email");
const { ensureUsername, makeUsername, normalise, usernameProblem } = require("../utils/usernames");
const { adminNames } = require("../utils/safety");
const BANNED = "This account has been banned.";

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

// Mirrors client-side validation in SignupPage.jsx — must stay in sync.
const validatePassword = (password) => {
  const checks = {
    length: typeof password === "string" && password.length >= 8,
    uppercase: /[A-Z]/.test(password || ""),
    number: /\d/.test(password || ""),
    special: /[!@#$%^&*()_\-+=[\]{};:'",.<>/?\\|`~]/.test(password || ""),
  };
  const failed = [];
  if (!checks.length) failed.push("at least 8 characters");
  if (!checks.uppercase) failed.push("an uppercase letter");
  if (!checks.number) failed.push("a number");
  if (!checks.special) failed.push("a special character");
  return failed;
};

const userResponse = (user) => ({
  id: user._id,
  name: user.name,
  username: user.username || "",
  email: user.email,
  hasPassword: Boolean(user.password),
  bio: user.bio || "",
  profilePicture: user.profilePicture || "",
  homeCountry: user.homeCountry || "",
  travelInterests: user.travelInterests || [],
  savedPosts: (user.savedPosts || []).map((id) => id.toString()),
  followingCount: (user.following || []).length,
  followerCount: (user.followers || []).length,
  isPrivate: Boolean(user.isPrivate),
  followRequestCount: (user.followRequests || []).length,
  // The Reports page shows only for the admin (ADMIN_USERNAMES)
  isAdmin: Boolean(user.username && adminNames().includes(user.username.toLowerCase())),
});

// REGISTER
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, email, and password",
      });
    }

    const passwordIssues = validatePassword(password);
    if (passwordIssues.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Password must contain ${passwordIssues.join(", ")}.`,
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      username: await makeUsername(name, email),
    });

    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      token,
      user: userResponse(user),
    });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during registration",
      error: error.message,
    });
  }
};

// LOGIN
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password",
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }
    if (user.bannedAt) return res.status(403).json({ success: false, message: BANNED });

    const token = generateToken(user._id);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: userResponse(user),
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during login",
      error: error.message,
    });
  }
};

// GOOGLE SIGN-IN — verifies the Google ID token, then finds-or-creates the user.
// We verify it against Google's tokeninfo endpoint (checks signature + expiry)
// and confirm the audience matches our own OAuth client id. An existing
// account is only linked when Google has verified the email, so nobody can
// sign in to someone else's account with an unverified address.
class GoogleError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function userFromGoogle(credential) {
  if (!credential || typeof credential !== "string") throw new GoogleError(400, "Missing Google credential");
  if (!process.env.GOOGLE_CLIENT_ID) throw new GoogleError(503, "Google sign-in is not configured");

  const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!verifyRes.ok) throw new GoogleError(401, "Invalid Google credential");
  const payload = await verifyRes.json();

  // Guard: the token must have been issued for OUR app.
  if (payload.aud !== process.env.GOOGLE_CLIENT_ID) throw new GoogleError(401, "Google credential audience mismatch");
  if (!payload.email) throw new GoogleError(401, "Google account has no email");
  if (String(payload.email_verified) !== "true") throw new GoogleError(401, "Google hasn't verified this email address");

  let user = await User.findOne({ email: payload.email });
  if (!user) {
    const name = payload.name || payload.email.split("@")[0];
    user = await User.create({
      name,
      username: await makeUsername(name, payload.email),
      email: payload.email,
      googleId: payload.sub,
      profilePicture: payload.picture || "",
    });
  } else if (user.bannedAt) {
    throw new GoogleError(403, BANNED);
  } else if (!user.googleId) {
    // Link Google to an existing local account.
    user.googleId = payload.sub;
    if (!user.profilePicture && payload.picture) {
      user.profilePicture = payload.picture;
    }
    await user.save();
  }
  return user;
}

// The popup flow: the page sends the `credential` from Google Identity Services.
exports.googleAuth = async (req, res) => {
  try {
    const user = await userFromGoogle(req.body?.credential);
    return res.status(200).json({
      success: true,
      message: "Google sign-in successful",
      token: generateToken(user._id),
      user: userResponse(user),
    });
  } catch (error) {
    if (error instanceof GoogleError) return res.status(error.status).json({ success: false, message: error.message });
    console.error("Google auth error:", error);
    res.status(500).json({ success: false, message: "Server error during Google sign-in" });
  }
};

// The full-page flow (no popup for an ad blocker to stop). Google posts the
// credential here as a form, through the site's own address (client/vercel.json
// passes /api/auth/google/redirect on to this server), so Google's
// double-submit cookie arrives too and is checked. The browser is then sent
// back to the app with a one-time code, swapped for a login at
// /google/exchange, so the login token never appears in an address.
const GOOGLE_CODE_MS = 2 * 60 * 1000;
const googleCodes = new Map(); // code -> { userId, expires }

const appUrl = (req) => {
  const known = ["http://localhost:5173", "https://nostosa.com", "https://www.nostosa.com", "https://nostosa.vercel.app", process.env.CLIENT_URL].filter(Boolean);
  // Vercel's pass-through says where the person was (x-forwarded-host); the
  // dev proxy keeps the Host. A call straight from the site has its Origin.
  // Anything else goes to the real site.
  const hosts = [req.get("x-forwarded-host"), req.get("host")].filter(Boolean);
  try {
    if (req.get("origin")) hosts.push(new URL(req.get("origin")).host);
  } catch {
    // not an address: ignore it
  }
  return known.find((u) => hosts.includes(new URL(u).host)) || process.env.CLIENT_URL || "https://nostosa.com";
};

const cookieValue = (req, name) => {
  for (const part of String(req.headers.cookie || "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
};

exports.googleRedirect = async (req, res) => {
  const back = (query) => res.redirect(303, `${appUrl(req)}/auth/google?${new URLSearchParams(query)}`);
  try {
    const sent = req.body?.g_csrf_token;
    if (!sent || sent !== cookieValue(req, "g_csrf_token")) return back({ error: "check" });

    const user = await userFromGoogle(req.body?.credential);
    const now = Date.now();
    for (const [c, v] of googleCodes) if (v.expires < now) googleCodes.delete(c);
    const code = crypto.randomBytes(24).toString("base64url");
    googleCodes.set(code, { userId: user._id.toString(), expires: now + GOOGLE_CODE_MS });
    return back({ code });
  } catch (error) {
    if (!(error instanceof GoogleError)) console.error("Google redirect error:", error);
    return back({ error: error instanceof GoogleError && error.status === 503 ? "off" : "failed" });
  }
};

exports.googleExchange = async (req, res) => {
  try {
    const code = typeof req.body?.code === "string" ? req.body.code : "";
    const found = googleCodes.get(code);
    googleCodes.delete(code); // one use only
    if (!found || found.expires < Date.now()) {
      return res.status(400).json({ success: false, message: "That sign-in link has expired. Try Google sign-in again." });
    }
    const user = await User.findById(found.userId);
    if (!user) return res.status(404).json({ success: false, message: "Account not found" });
    if (user.bannedAt) return res.status(403).json({ success: false, message: BANNED });
    return res.status(200).json({ success: true, token: generateToken(user._id), user: userResponse(user) });
  } catch (error) {
    console.error("Google exchange error:", error);
    res.status(500).json({ success: false, message: "Server error during Google sign-in" });
  }
};

// GET CURRENT USER
exports.getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    if (!user.username) await ensureUsername(user);

    return res.status(200).json({
      success: true,
      user: userResponse(user),
    });
  } catch (error) {
    console.error("Get current user error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};

// CHANGE PASSWORD — requires current password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Both current and new password are required",
      });
    }

    const passwordIssues = validatePassword(newPassword);
    if (passwordIssues.length > 0) {
      return res.status(400).json({
        success: false,
        message: `New password must contain ${passwordIssues.join(", ")}.`,
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      return res
        .status(401)
        .json({ success: false, message: "Current password is incorrect" });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.status(200).json({ success: true, message: "Password updated" });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({
      success: false,
      message: "Server error changing password",
      error: error.message,
    });
  }
};

// CHANGE EMAIL — requires current password
// FORGOTTEN PASSWORD
// POST /api/auth/password/forgot { email } emails a link that works once, for
// 30 minutes. The answer is the same whether or not the email has an account,
// and the lookup and sending happen after answering, so the timing doesn't
// tell either. Only a hash of the link's secret is stored. A Google-only
// account can use this to set a password.
const RESET_MS = 30 * 60 * 1000;
const RESEND_GAP_MS = 60 * 1000; // one email a minute per account
const HOURLY_EMAILS = 30; // all accounts together, to protect the free quota
const sentTimes = [];
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const resetEmail = (name, link) => {
  const text = [
    `Hi ${name},`,
    "",
    "Someone (hopefully you) asked to reset the password for your Nostosa account. Choose a new one here:",
    "",
    link,
    "",
    "The link works once, for 30 minutes. If it wasn't you, ignore this email: your password stays as it is.",
    "",
    "Nostosa",
  ].join("\n");
  const safeName = String(name).replace(/[<>&"]/g, "");
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1b2033;max-width:480px">
<p>Hi ${safeName},</p>
<p>Someone (hopefully you) asked to reset the password for your Nostosa account.</p>
<p><a href="${link}" style="display:inline-block;background:#f4a65c;color:#1b2033;padding:12px 20px;border-radius:999px;font-weight:600;text-decoration:none">Choose a new password</a></p>
<p style="color:#5b6075">The link works once, for 30 minutes. If it wasn't you, ignore this email: your password stays as it is.</p>
<p>Nostosa</p></div>`;
  return { subject: "Reset your Nostosa password", text, html };
};

const sendResetLink = async (email, siteUrl) => {
  const user = await User.findOne({ email })
    .collation({ locale: "en", strength: 2 })
    .select("+resetTokenExpires");
  if (!user) return;
  const now = Date.now();
  if (user.resetTokenExpires && user.resetTokenExpires.getTime() - RESET_MS + RESEND_GAP_MS > now) return;
  while (sentTimes.length && sentTimes[0] < now - 60 * 60 * 1000) sentTimes.shift();
  if (sentTimes.length >= HOURLY_EMAILS) {
    console.error("Password reset: hourly email cap reached");
    return;
  }
  sentTimes.push(now);

  const token = crypto.randomBytes(32).toString("base64url");
  user.resetTokenHash = hashToken(token);
  user.resetTokenExpires = new Date(now + RESET_MS);
  await user.save();
  // In the #fragment: browsers never send it on, to a server or in a Referer
  await sendEmail({ to: user.email, ...resetEmail(user.name, `${siteUrl}/reset-password#token=${token}`) });
};

exports.forgotPassword = async (req, res) => {
  if (!emailReady()) {
    return res.status(503).json({
      success: false,
      message: "Password reset by email isn't switched on yet. Ask for help from the contact page.",
    });
  }
  const email = String(req.body?.email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ success: false, message: "Enter a valid email." });
  }
  const siteUrl = appUrl(req);
  res.status(200).json({
    success: true,
    message: "If that email has a Nostosa account, a link to reset the password is on its way. It works for 30 minutes.",
  });
  sendResetLink(email, siteUrl).catch((error) => console.error("Password reset email error:", error.message));
};

// POST /api/auth/password/reset { token, password }: sets the new password,
// logs out every other device and logs this one in
exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (typeof token !== "string" || token.length < 20 || token.length > 100) {
      return res.status(400).json({ success: false, message: "This reset link isn't complete. Open it from the email again." });
    }
    const issues = validatePassword(typeof password === "string" ? password : "");
    if (issues.length > 0) {
      return res.status(400).json({ success: false, message: `The new password must contain ${issues.join(", ")}.` });
    }
    const hashed = await bcrypt.hash(password, await bcrypt.genSalt(10));
    // Whole seconds, as login tokens count time, so the new one still counts
    const sessionsFrom = new Date(Math.floor(Date.now() / 1000) * 1000);
    // One step, so the link can't be used twice at once
    const user = await User.findOneAndUpdate(
      { resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } },
      { $set: { password: hashed, resetTokenHash: null, resetTokenExpires: null, sessionsFrom } },
      { new: true },
    );
    if (!user) {
      return res.status(400).json({ success: false, message: "This reset link has expired or was already used. Ask for a new one." });
    }
    return res.status(200).json({ success: true, token: generateToken(user._id), user: userResponse(user) });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(500).json({ success: false, message: "Couldn't reset the password. Try again." });
  }
};

exports.changeEmail = async (req, res) => {
  try {
    const { currentPassword, newEmail } = req.body;

    if (!currentPassword || !newEmail) {
      return res.status(400).json({
        success: false,
        message: "Current password and new email are required",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return res
        .status(400)
        .json({ success: false, message: "Please enter a valid email" });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      return res
        .status(401)
        .json({ success: false, message: "Password is incorrect" });
    }

    const conflict = await User.findOne({ email: newEmail });
    if (conflict && conflict._id.toString() !== user._id.toString()) {
      return res
        .status(409)
        .json({ success: false, message: "Email is already in use" });
    }

    user.email = newEmail;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Email updated",
      user: userResponse(user),
    });
  } catch (error) {
    console.error("Change email error:", error);
    res.status(500).json({
      success: false,
      message: "Server error changing email",
      error: error.message,
    });
  }
};

// UPDATE PROFILE — name, bio, profilePicture, homeCountry, travelInterests
exports.updateProfile = async (req, res) => {
  try {
    const { name, bio, profilePicture, homeCountry, travelInterests, username } =
      req.body;

    const updates = {};
    if (typeof username === "string") {
      const wanted = normalise(username);
      const current = (await User.findById(req.user.id).select("username").lean())?.username || "";
      const problem = usernameProblem(wanted, current);
      if (problem) return res.status(400).json({ success: false, message: problem });
      const taken = await User.exists({ username: wanted, _id: { $ne: req.user.id } });
      if (taken) return res.status(409).json({ success: false, message: "That username is taken. Try another." });
      updates.username = wanted;
    }
    if (typeof name === "string" && name.trim()) updates.name = name.trim();
    if (typeof bio === "string") updates.bio = bio;
    if (typeof profilePicture === "string")
      updates.profilePicture = profilePicture;
    if (typeof homeCountry === "string") updates.homeCountry = homeCountry;
    if (Array.isArray(travelInterests)) updates.travelInterests = travelInterests;

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated",
      user: userResponse(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "That username is taken. Try another." });
    }
    console.error("Update profile error:", error);
    res.status(500).json({
      success: false,
      message: "Server error updating profile",
      error: error.message,
    });
  }
};
