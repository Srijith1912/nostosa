import PostForm from "./PostForm";

// The owner's edit form: the New post form, filled in.
// onSave(updates) saves and throws if that fails.
export default function EditPostDialog({ post, onClose, onSave }) {
  return (
    <PostForm
      post={post}
      title="Edit post"
      submitLabel="Save"
      busyLabel="Saving…"
      errorText="Couldn't save your changes. Try again."
      onSubmit={async ({ tripId, ...updates }) => {
        // Only send the trip when it changed. A trip whose sharing is off isn't in
        // the post we were given, and shouldn't be dropped by fixing a typo.
        if (tripId !== (post.trip?._id || null)) updates.tripId = tripId;
        await onSave(updates);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
