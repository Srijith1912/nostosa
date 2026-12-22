import { useSyncExternalStore } from "react";

// Whether the browser thinks it has a connection (it can be wrong the other
// way: "online" on a Wi-Fi with no internet, so a failed request still counts).
const watch = (onChange) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

export default function useOnline() {
  return useSyncExternalStore(watch, () => navigator.onLine, () => true);
}
