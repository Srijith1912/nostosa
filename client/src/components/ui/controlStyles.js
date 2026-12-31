// The shared look of text fields and field-like buttons (Input, Select,
// DatePicker): 52px tall, the field radius, an amber focus ring, coral when
// aria-invalid.
export const CONTROL =
  "w-full h-[52px] rounded-field bg-bg border border-line text-text text-base " +
  "placeholder:text-text-muted transition " +
  "focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 " +
  // A box that was left wrong or empty when the form was sent: coral (aria-invalid)
  "aria-[invalid=true]:border-coral aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-coral/25 " +
  "disabled:opacity-60 disabled:cursor-not-allowed";
