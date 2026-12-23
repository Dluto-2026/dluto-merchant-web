import React, { useEffect, useState } from "react";
import { Button } from "../ui";
import { useResource } from "./shared";
import { itemApi } from "./itemsApi";
import { catalogApi } from "./catalogApi";
import { changesFrom, contentProblems } from "./reviewSummary";
import { orderTime } from "./vendorCommerce";
import { cardState, changeKind, kindTitle, stepProgress } from "./pendingChanges";

// One read per draft version is enough to name the kind of change; failures fall back to a plain "Edit".
const kinds = new Map();

function loadKind(storeId, draft) {
  const key = `${storeId}:${draft.id}:${draft.version}`;
  if (!kinds.has(key)) {
    kinds.set(key, (async () => {
      try {
        const full = await itemApi.read(storeId, draft.id);
        const catalogDone = contentProblems(full).length === 0;
        if (full.purpose !== "AMEND") return { kind: "new", catalogDone };
        try {
          const current = await catalogApi.read(storeId, full.targetItemId);
          return { kind: changeKind("AMEND", changesFrom(full, current)), catalogDone };
        } catch {
          return { kind: "edit", catalogDone };
        }
      } catch {
        return { kind: "edit", catalogDone: undefined };
      }
    })());
  }
  return kinds.get(key);
}

function useKind(storeId, draft) {
  const [info, setInfo] = useState({ kind: "edit", catalogDone: undefined });
  useEffect(() => {
    let active = true;
    loadKind(storeId, draft).then(value => active && setInfo(value));
    return () => { active = false; };
  }, [storeId, draft.id, draft.version]);
  return info;
}

function ChangeCard({ storeId, draft, canPublish, onOpen, onPublish }) {
  const { kind, catalogDone } = useKind(storeId, draft);
  const { done, total } = stepProgress(draft, catalogDone);
  const state = cardState(draft, { canPublish, catalogDone });
  const ready = state.action === "publish" || state.action === "view";
  return <li className={`portal-record pending-card${ready ? " ready" : ""}`}>
    <div>
      <h3>{kindTitle(kind, draft.itemName)}</h3>
      <p>{done} of {total} steps done{draft.updatedAt ? ` · Saved ${orderTime(draft.updatedAt)}` : ""}</p>
      <span className={`portal-chip portal-chip-${ready ? "green" : "amber"}`}>{state.label}</span>
    </div>
    <Button secondary={state.action !== "publish"} onClick={() => state.action === "publish" ? onPublish(draft.id) : onOpen(draft.id)}
      aria-label={`${state.actionLabel}: ${kindTitle(kind, draft.itemName)}`}>{state.actionLabel}</Button>
  </li>;
}

export function PendingChanges({ storeId, drafts, canPublish, onOpen, onPublish }) {
  if (!drafts.length) return <p className="review-muted pending-empty">Nothing is waiting.</p>;
  return <section aria-label="Pending changes">
    <h3 className="pending-heading">{drafts.length === 1 ? "1 change waiting" : `${drafts.length} changes waiting`}</h3>
    <ul className="portal-records pending-list">
      {drafts.map(draft => <ChangeCard key={draft.id} storeId={storeId} draft={draft} canPublish={canPublish}
        onOpen={onOpen} onPublish={onPublish} />)}
    </ul>
  </section>;
}

export function PastChanges({ drafts, onPublished }) {
  if (!drafts.length) return null;
  return <details className="pending-past"><summary>Past changes ({drafts.length})</summary>
    <ul className="portal-records">
      {drafts.map(draft => <li key={draft.id} className="portal-record">
        <div><h3>{draft.itemName || "Untitled item"}</h3>
          {draft.updatedAt && <p>Published {orderTime(draft.updatedAt)}</p>}</div>
        {draft.resultItemId && <Button secondary onClick={() => onPublished(draft.resultItemId)}
          aria-label={`View catalog item ${draft.itemName}`}>View catalog item</Button>}
      </li>)}
    </ul>
  </details>;
}

export function usePendingCount(storeId) {
  const result = useResource(() => itemApi.list(storeId, { page: 0, status: "DRAFT", q: "" }), `item-pending-banner:${storeId}`);
  if (result.error) return 0;
  return result.data?.totalElements ?? result.data?.items?.length ?? 0;
}

export function PendingBanner({ storeId, onSee }) {
  const result = useResource(() => itemApi.list(storeId, { page: 0, status: "DRAFT", q: "" }), `item-pending-banner:${storeId}`);
  const count = result.data?.totalElements ?? result.data?.items?.length ?? 0;
  if (result.error || !count) return null;
  return <div className="pending-banner" role="status">
    <strong>{count === 1 ? "1 change waiting" : `${count} changes waiting`}</strong>
    <span>New dishes and edits that are not published yet.</span>
    <Button secondary onClick={onSee}>See changes</Button>
  </div>;
}
