"use client";
import { useSyncExternalStore } from "react";

function read() {
  try {
    return localStorage.getItem("relay.theme") || "system";
  } catch {
    return "system";
  }
}
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}
export function Theme() {
  const mode = useSyncExternalStore(subscribe, read, () => "system");
  return (
    <select
      aria-label="Color theme"
      className="theme"
      value={mode}
      onChange={(event) => {
        const next = event.target.value;
        try {
          localStorage.setItem("relay.theme", next);
        } catch {
          /* Keep the selection for this page. */
        }
        document.documentElement.dataset.theme =
          next === "system"
            ? matchMedia("(prefers-color-scheme: dark)").matches
              ? "dark"
              : "light"
            : next;
        window.dispatchEvent(new Event("storage"));
      }}
    >
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  );
}
