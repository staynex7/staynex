import { useEffect, useState } from "react";
import { api } from "../api/client.js";

let cached = null;
let inflight = null;

/** Public, admin-editable settings (service fee, support contact, legal text). */
export function useSiteSettings() {
  const [settings, setSettings] = useState(cached);
  useEffect(() => {
    if (cached) return;
    inflight = inflight || api.publicSettings().then((s) => (cached = s)).catch(() => null);
    inflight.then((s) => { if (s) setSettings(s); inflight = null; });
  }, []);
  return settings;
}
