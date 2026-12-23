import { useEffect, useRef, useState } from "react";
import { requestKey } from "../api";
import { useDraftNavigationGuard } from "./navigation";

// Keep the exact closure (including a selected File) and key until an uncertain write is resolved.
export function useItemAction(onAccepted, dirty = false) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(null), [uncertain, setUncertain] = useState(false);
  const mounted = useRef(true), flight = useRef(false), pending = useRef(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useDraftNavigationGuard(() => dirty || flight.current || !!pending.current,
    () => flight.current || !!pending.current);
  async function run(write) {
    if (flight.current || error?.status === 409 || (uncertain && write)) return;
    const attempt = pending.current || { key: requestKey(), write };
    pending.current = attempt;
    flight.current = true;
    setBusy(true); setError(null);
    try {
      const accepted = await attempt.write(attempt.key);
      pending.current = null;
      flight.current = false;
      if (mounted.current) { setUncertain(false); onAccepted(accepted); }
    } catch (failure) {
      const unknown = !failure.status || failure.status >= 500;
      if (!unknown) pending.current = null;
      if (mounted.current) { setError(failure); setUncertain(unknown); }
    } finally {
      flight.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return { busy, error, uncertain, locked: busy || uncertain || error?.status === 409,
    run, retry: () => run(), setError, isActive: () => flight.current || !!pending.current };
}
