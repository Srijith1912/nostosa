// server/middleware/authMiddleware.js

const jwt = require("jsonwebtoken");
const User = require("../models/User");

const refuse = (res, message) => res.status(401).json({ success: false, message });

// Lets a request through only with a good login token ("Authorization: Bearer
// <token>") for an account that still exists. A token from before the
// account's sessionsFrom (set by a password reset) no longer counts, so a reset
// logs out every device. Sets req.user = { id } for the routes after it.
const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return refuse(res, "No token provided or invalid format");
  }

  let decoded;
  try {
    decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
  } catch (error) {
    return refuse(res, "Invalid or expired token");
  }

  let user;
  try {
    user = await User.findById(decoded.id).select("sessionsFrom bannedAt").lean();
  } catch (error) {
    if (error.name === "CastError") return refuse(res, "Invalid or expired token");
    // The database being unreachable isn't a reason to log someone out
    console.error("Auth check error:", error.message);
    return res.status(503).json({ success: false, message: "Couldn't check your login. Try again." });
  }
  if (!user) return refuse(res, "This account no longer exists");
  if (user.bannedAt) return refuse(res, "This account has been banned.");
  if (user.sessionsFrom && decoded.iat < Math.floor(user.sessionsFrom.getTime() / 1000)) {
    return refuse(res, "Please log in again");
  }

  req.user = decoded;
  next();
};

module.exports = authMiddleware;
