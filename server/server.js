const express = require("express");
const cors = require("cors");
require("dotenv").config();
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const tripRoutes = require("./routes/tripRoutes");
const postRoutes = require("./routes/postRoutes");
const exploreRoutes = require("./routes/exploreRoutes");
const userRoutes = require("./routes/userRoutes");
const weatherRoutes = require("./routes/weatherRoutes");
const photoRoutes = require("./routes/photoRoutes");
const geoRoutes = require("./routes/geoRoutes");
const groupRoutes = require("./routes/groupRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const { backfillUsernames } = require("./utils/usernames");

const app = express();

connectDB().then(() => backfillUsernames()).catch((err) => console.error("Username backfill:", err.message));

// Middleware
const allowedOrigins = [
  "http://localhost:5173",
  "https://nostosa.com",
  "https://www.nostosa.com",
  "https://nostosa.vercel.app",
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/explore", exploreRoutes);
app.use("/api/users", userRoutes);
app.use("/api/weather", weatherRoutes);
app.use("/api/photos", photoRoutes);
app.use("/api/geo", geoRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/dms", require("./routes/dmRoutes"));
app.use("/api/stories", require("./routes/storyRoutes"));
app.use("/api/notifications", notificationRoutes);
app.use("/api/reports", require("./routes/reportRoutes"));

const PORT = process.env.PORT || 5000;

// Test route (no DB yet)
app.get("/api/test", (req, res) => {
  res.json({ message: "Server is running!" });
});

// Start server. Express 5 calls this callback with an error when listening
// fails (e.g. the port is taken), so check it before claiming success.
app.listen(PORT, (err) => {
  if (err) {
    const reason =
      err.code === "EADDRINUSE"
        ? `port ${PORT} is already in use (another server is probably still running)`
        : err.message;
    console.error(`❌ Server failed to start: ${reason}`);
    process.exit(1);
  }
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
