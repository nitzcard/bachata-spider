import { useSyncExternalStore } from "react";
import { Admin } from "@/admin/Admin";
import { Home } from "@/Home";

// Hash routes (#/admin) keep GitHub Pages happy without a router or 404 fallback.
const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export default function App() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return hash.startsWith("#/admin") ? <Admin /> : <Home />;
}
