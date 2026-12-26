const Group = require("../models/Group");

// Who someone is to a trip, and what they may do with it.
//   owner     made it: everything, as before groups
//   leader    leader or co-leader of its group: edits directly
//   member    in its group: edits go to a leader first when the group's
//             editMode is "anyone"; with "leaders" they only look
// The owner always edits their own trip, even in a "leaders" group.
// Notes stay the owner's alone. Returns null when they can't see it at all.
async function tripAccess(trip, userId) {
  const me = String(userId);
  const isOwner = String(trip.userId?._id || trip.userId) === me;
  let group = null;
  let role = null;
  if (trip.group) {
    group = await Group.findById(trip.group._id || trip.group).select("name kind editMode members").lean();
    const m = group?.members.find((x) => String(x.user) === me);
    role = m ? m.role : null;
  }
  if (!isOwner && !role) return null;
  const leads = role === "leader" || role === "coleader";
  const canEdit = isOwner || leads;
  return {
    userId: me,
    isOwner,
    role: isOwner ? "owner" : leads ? "leader" : "member",
    groupRole: role,
    canEdit,
    canSuggest: !canEdit && group?.editMode === "anyone",
    canDecide: leads || isOwner,
    group: group ? { id: group._id, name: group.name, kind: group.kind, editMode: group.editMode } : null,
  };
}

// The trip as someone in its group sees it: the owner's notes stay private
function tripFor(trip, access) {
  const plain = typeof trip.toObject === "function" ? trip.toObject() : { ...trip };
  if (!access.isOwner) {
    delete plain.notes;
    // "On my profile" is each member's own switch
    plain.showOnProfile = (plain.shownBy || []).some((u) => String(u) === String(access.userId));
  }
  delete plain.shownBy;
  return { ...plain, access };
}

module.exports = { tripAccess, tripFor };
