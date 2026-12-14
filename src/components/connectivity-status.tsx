"use client";

import { useEffect, useState } from "react";

type ConnectionState = "checking" | "online" | "offline";

export function ConnectivityStatus() {
  const [state, setState] = useState<ConnectionState>("checking");

  useEffect(() => {
    const update = () => setState(typeof navigator !== "undefined" && navigator.onLine ? "online" : "offline");
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const label = state === "offline"
    ? "Offline — reconnecting automatically when network returns"
    : state === "checking"
      ? "Checking connection"
      : "Network available";

  return (
    <span className="ghop-connectivity" data-state={state} role="status" aria-live="polite" title={label}>
      <span className="ghop-connectivity-dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
