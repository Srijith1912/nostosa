const mongoose = require("mongoose");

const { ObjectId } = mongoose.Schema.Types;

// One line in someone's bell. The words are made on the client from type,
// actor and group (components/notifications), so they can change without a
// migration. groupName is kept for groups that have since been deleted.
//
// type: group_invite · join_request · join_accepted · made_coleader ·
//       new_leader · delete_vote · delete_vote_passed · group_deleted · removed ·
//       (reports, a warning) post_removed · comment_removed · message_removed · group_removed ·
//       (trips) link_request · link_accepted · link_declined · trip_linked ·
//       trip_unlinked · trip_changed · trip_suggestion · suggestion_accepted ·
//       suggestion_declined · trip_deleted (its maker deleted it) · chat ·
//       (private profiles) follow_request · follow_accepted
//       (direct messages) dm_request: someone you don't follow wrote to you
// data.trip / data.tripTitle name the trip; data.line is the first change line
const notificationSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true },
    type: { type: String, required: true },
    actor: { type: ObjectId, ref: "User", default: null },
    group: { type: ObjectId, ref: "Group", default: null },
    groupName: { type: String, default: "" },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    read: { type: Boolean, default: false },
    // Old ones go by themselves after 90 days
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 90 },
  },
  { versionKey: false },
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, read: 1 });

module.exports = mongoose.model("Notification", notificationSchema);
