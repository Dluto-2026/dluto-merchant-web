import { useEffect, useRef, useState } from 'react';
import { requestKey, session } from '../api';
import { pendingStorageKey, readPending, confirmedReceipt, clearPending } from './catalogPending';
import { catalogApi } from './catalogApi';

export function useCatalogCommand(storeId, onAccepted) {
  const account = session()?.user?.userId;
  const storageKey = pendingStorageKey(account, storeId);
  const [marker, setMarker] = useState(() => {
    return readPending(sessionStorage, account, storeId);
  });
  const [busy, setBusy] = useState(false), [error, setError] = useState(null), [receipt, setReceipt] = useState(null);
  const pending = useRef(null), mounted = useRef(true), working = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const clear = () => {
      if (session()?.user?.userId !== account) { sessionStorage.removeItem(storageKey); pending.current = null; setMarker(null); setReceipt(null); }
    };
    const denied = event => { if (event.detail.storeId === storeId) { sessionStorage.removeItem(storageKey); pending.current = null; setMarker(null); setReceipt(null); } };
    window.addEventListener('merchant-items-denied', denied);
    window.addEventListener('merchant-session', clear);
    return () => { mounted.current = false; window.removeEventListener('merchant-session', clear); window.removeEventListener('merchant-items-denied', denied); };
  }, [storageKey, account]);
  function removeMarker(requestKey) {
    clearPending(sessionStorage, account, storeId, requestKey);
    if (pending.current?.key === requestKey) pending.current = null;
    if (mounted.current) {
      setMarker(current => current?.key === requestKey
        ? readPending(sessionStorage, account, storeId) : current);
    }
  }
  async function dispatch(attempt) {
    if (working.current || session()?.user?.userId !== account) return;
    working.current = true; setBusy(true); setError(null);
    try {
      const result = await catalogApi.command(storeId, attempt.path, attempt.body, attempt.key, attempt.method);
      removeMarker(attempt.key);
      if (mounted.current) { setReceipt(result); await onAccepted?.(result); }
      return result;
    } catch (failure) {
      if (failure.status && failure.status < 500) removeMarker(attempt.key);
      if (mounted.current) setError(failure);
    } finally { working.current = false; if (mounted.current) setBusy(false); }
  }
  async function run({ path, body, targetId, kind = 'item', method = 'POST' }) {
    if (marker || working.current || readPending(sessionStorage, account, storeId)) return;
    const key = requestKey();
    const next = { account, storeId, key, targetId, kind, operation: path, expectedVersion: body.expectedVersion };
    sessionStorage.setItem(storageKey, JSON.stringify(next)); setMarker(next);
    pending.current = { path, body, key, method };
    return dispatch(pending.current);
  }
  async function recover() {
    if (!marker || working.current || session()?.user?.userId !== account) return;
    working.current = true; setBusy(true); setError(null);
    try {
      const result = await catalogApi.recover(storeId, marker);
      const recorded = confirmedReceipt(marker, result);
      if (!recorded) throw new Error('No recorded receipt yet. The result remains unresolved; do not issue a new command.');
      removeMarker(marker.key); if (mounted.current) { setReceipt(recorded); await onAccepted?.(result); }
    } catch (failure) { if (mounted.current) setError(failure); }
    finally { working.current = false; if (mounted.current) setBusy(false); }
  }
  function clearConflict() {
    if (!working.current && !marker) setError(null);
  }
  return { run, busy, error, receipt, marker, recover, clearConflict, conflicted:error?.status === 409, retry: pending.current ? () => dispatch(pending.current) : null };
}
