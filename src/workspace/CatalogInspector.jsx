import React, { useEffect, useState } from "react";
import { session } from "../api";
import { Button, Card } from "../ui";
import { catalogCurl, setCatalogInspection, subscribeCatalogInspection } from "./catalogInspection";

export default function CatalogInspector({ storeId }) {
  const [enabled, setEnabled] = useState(false);
  const [entries, setEntries] = useState([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const accountId = session()?.user?.userId;
    const unsubscribe = subscribeCatalogInspection(setEntries);
    function clearOnAccountChange() {
      if (!session() || session()?.user?.userId !== accountId) {
        setEnabled(false);
        setCatalogInspection(storeId, false);
      }
    }
    window.addEventListener("merchant-session", clearOnAccountChange);
    return () => {
      unsubscribe();
      window.removeEventListener("merchant-session", clearOnAccountChange);
      setCatalogInspection(storeId, false);
    };
  }, [storeId]);

  function toggle(event) {
    const checked = event.target.checked;
    setEnabled(checked);
    setCatalogInspection(storeId, checked);
    setMessage("");
  }

  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied sanitized data.");
    } catch {
      setMessage("Clipboard unavailable. Select and copy the displayed JSON.");
    }
  }

  function download(entry) {
    const transcript = { kind: "observed sanitized HTTP attempt", capturedAt: new Date().toISOString(), entry };
    const blob = new Blob([JSON.stringify(transcript, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `catalog-attempt-${entry.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return <Card title="Catalog API inspector">
    <label><input type="checkbox" checked={enabled} onChange={toggle}/> Capture this store’s item API requests</label>
    <p>Opt-in, in-memory capture of the last 30 attempts. Tokens, private URLs and file bytes are excluded.
      Enable capture, then refresh or use an item action. Leaving this page clears capture.</p>
    {enabled && <Button secondary onClick={() => setCatalogInspection(storeId, true)}>Clear capture</Button>}
    {message && <p role="status">{message}</p>}
    {entries.map(entry => <details key={entry.id}>
      <summary>{entry.method} {entry.path} — {entry.status || "No response"} · {entry.ms} ms · attempt {entry.attempt}</summary>
      <pre style={{ overflowX: "auto", maxHeight: 420 }}>{JSON.stringify(entry, null, 2)}</pre>
      <div className="workspace-actions">
        <Button secondary onClick={() => copy(JSON.stringify(entry.request ?? null, null, 2))}>Copy request</Button>
        <Button secondary onClick={() => copy(JSON.stringify(entry.response ?? null, null, 2))}>Copy response</Button>
        <Button secondary onClick={() => copy(catalogCurl(entry))}>Copy sanitized curl</Button>
        <Button secondary onClick={() => download(entry)}>Download attempt</Button>
      </div>
    </details>)}
  </Card>;
}
