import React, { useEffect, useRef, useState } from "react";
import { requestKey, session } from "../api";
import { Button, ErrorBanner, Icon } from "../ui";
import { itemApi } from "./itemsApi";

// Starts a new item draft. The same request key is reused on retry so a slow network never creates two drafts.
export function useStartItem(storeId, onOpen) {
  const [creating, setCreating] = useState(false), [error, setError] = useState(null);
  const inFlight = useRef(false), mounted = useRef(true);
  const storageKey = `merchant-item-create:${session()?.user?.userId || "current-user"}:${storeId}`;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  async function start() {
    if (inFlight.current) return;
    inFlight.current = true;
    setCreating(true);
    setError(null);
    try {
      let key = sessionStorage.getItem(storageKey);
      if (!key) { key = requestKey(); sessionStorage.setItem(storageKey, key); }
      const draft = await itemApi.start(storeId, key);
      if (sessionStorage.getItem(storageKey) === key) sessionStorage.removeItem(storageKey);
      if (mounted.current) onOpen(draft.id);
    } catch (failure) {
      if (mounted.current) setError(failure);
    } finally {
      inFlight.current = false;
      if (mounted.current) setCreating(false);
    }
  }
  return { start, creating, error };
}

export function AddItemButton({ action }) {
  return <Button onClick={action.start} loading={action.creating}>
    <Icon name="plus" size={17} /> {action.error ? "Retry adding item" : "Add item"}
  </Button>;
}

export function AddItemError({ action }) {
  if (!action.error) return null;
  return <>
    <ErrorBanner error={action.error}/>
    {![403, 404].includes(action.error.status) && <p className="portal-copy">Retry uses the same request to avoid creating another draft.</p>}
  </>;
}
