import { useSyncExternalStore } from "react";

function current() {
  return window.location.hash.replace(/^#/, "") || "/";
}

function subscribe(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}

export function useRoute(): string[] {
  const path = useSyncExternalStore(subscribe, current, () => "/");
  return path.split("/").filter(Boolean);
}

export function go(hash: string) {
  window.location.hash = hash.replace(/^#/, "");
}
