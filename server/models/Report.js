const mongoose = require("mongoose");

// One person's report on one thing: a post, a comment, a person, a group
// chat message or a group. The admin answers on the Reports page
// (controllers/reportController.js); a post hides itself after 3 open reports.
const REASONS = ["spam", "harass", "hate", "sexual", "violence", "scam", "other"];
const KINDS = ["post", "comment", "user", "message", "group"];

const reportSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: KINDS, required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true },
    // The post a comment is on, or the group a message is in
    parent: { type: mongoose.Schema.Types.ObjectId, default: null },
    // Who made the thing (for a person: the person; for a group: its leader)
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, enum: REASONS, required: true },
    note: { type: String, default: "", maxlength: 500 },
    // What it said when it was reported, so the admin sees it even if it changes
    preview: {
      title: { type: String, default: "" },
      text: { type: String, default: "" },
      image: { type: String, default: "" },
      where: { type: String, default: "" },
    },
    status: { type: String, enum: ["open", "kept", "removed", "banned"], default: "open" },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

reportSchema.index({ kind: 1, target: 1, reporter: 1 }, { unique: true });
reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ owner: 1 });

module.exports = mongoose.model("Report", reportSchema);
module.exports.REASONS = REASONS;
module.exports.KINDS = KINDS;
