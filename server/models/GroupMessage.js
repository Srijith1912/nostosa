const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// A message in a group's chat. Everyone in the group sees every message,
// including the ones sent before they joined.
//   photos  Cloudinary links (up to 4)
//   replyTo the message it answers
//   share   a card for one of the group's trips, a day of it, or one stop:
//           { kind: "trip" | "day" | "stop", trip, day (0-based), stop (0-based),
//             title, subtitle, imageQuery } (the words as they were when shared)
//   deleted taken back for everyone: the text and photos are gone. deletedBy
//           says who: "sender", or "leader" (a leader or co-leader removed it)
//   hiddenFor people who deleted it just for themselves
const shareSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["trip", "day", "stop"], required: true },
    trip: { type: ObjectId, ref: "Trip", required: true },
    day: { type: Number, default: null },
    stop: { type: Number, default: null },
    title: { type: String, default: "" },
    subtitle: { type: String, default: "" },
    imageQuery: { type: String, default: "" },
  },
  { _id: false },
);

const groupMessageSchema = new mongoose.Schema(
  {
    group: { type: ObjectId, ref: "Group", required: true },
    user: { type: ObjectId, ref: "User", required: true },
    text: { type: String, default: "", maxlength: 2000 },
    photos: { type: [String], default: [] },
    replyTo: { type: ObjectId, ref: "GroupMessage", default: null },
    share: { type: shareSchema, default: null },
    // A reply to a story (direct chats): the story's photo and words, kept
    // here because the story itself goes after 24 hours
    story: {
      type: new mongoose.Schema({ photo: String, caption: String, at: Date }, { _id: false }),
      default: null,
    },
    deleted: { type: Boolean, default: false },
    deletedBy: { type: String, enum: ["sender", "leader", ""], default: "" },
    hiddenFor: [{ type: ObjectId, ref: "User" }],
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

groupMessageSchema.index({ group: 1, _id: -1 });
groupMessageSchema.index({ user: 1 });

module.exports = mongoose.model("GroupMessage", groupMessageSchema);
