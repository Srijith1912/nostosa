import { useState, useSyncExternalStore } from "react";
import { CheckCircle2, Share, Smartphone } from "lucide-react";
import { Button } from "../ui";
import { askToInstall, installState, watchInstall } from "../../utils/pwa";

// Settings → Install the app. The browser's own install dialog where there is
// one (Chrome, Edge, Android); the Share-sheet steps on iPhone and iPad.
export default function InstallApp() {
  const state = useSyncExternalStore(watchInstall, installState, () => "other");
  const [declined, setDeclined] = useState(false);

  if (state === "installed") {
    return (
      <p className="flex items-start gap-2 text-sm text-text-2">
        <CheckCircle2 size={18} aria-hidden="true" className="mt-px shrink-0 text-teal-soft light:text-teal-deep" />
        Nostosa is installed on this device.
      </p>
    );
  }
  if (state === "ready") {
    return (
      <div className="space-y-3">
        <Button icon={Smartphone} onClick={async () => setDeclined(!(await askToInstall()))}>
          Install Nostosa
        </Button>
        {declined && <p role="status" className="text-sm text-text-2">Not installed. You can do it later from here.</p>}
      </div>
    );
  }
  if (state === "apple") {
    return (
      <ol className="list-decimal space-y-1 pl-5 text-sm text-text-2">
        <li>
          Open Nostosa in Safari and tap Share{" "}
          <Share size={15} aria-label="(the square with an arrow)" className="inline -mt-1 text-text" />.
        </li>
        <li>Choose Add to Home Screen, then Add.</li>
      </ol>
    );
  }
  return (
    <p className="text-sm text-text-2">
      Open your browser's menu and choose Install app or Add to Home screen. Not every browser offers it; Chrome,
      Edge and Safari do.
    </p>
  );
}
