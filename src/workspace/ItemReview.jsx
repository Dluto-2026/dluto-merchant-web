import React from "react";
import { Button, Card, Notice } from "../ui";
import { DataFields, Resource, useResource } from "./shared";
import { catalogApi } from "./catalogApi";
import { useCatalogCommand } from "./catalogCommand";
import CatalogCommandStatus from "./CatalogCommandStatus";
import { changesFrom, readiness, summarize } from "./reviewSummary";

function Checklist({ rows, onStep }) {
  return <ul className="review-checks" aria-label="Before you finish">
    {rows.map(row => <li key={row.key} className={row.done ? "done" : "todo"}>
      <span className="review-mark" aria-hidden="true">{row.done ? "✓" : "!"}</span>
      <span>{row.label}{!row.done && <small> — {row.hint ?? "not finished"}</small>}</span>
      {!row.done && onStep && <Button secondary onClick={() => onStep(row.key)}>Finish this</Button>}
    </li>)}
  </ul>;
}

function Summary({ draft, categories }) {
  const summary = summarize(draft, categories);
  return <>
    <section className="review-block">
      <h3>About the item</h3>
      <dl className="review-lines">
        {summary.lines.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
    <section className="review-block">
      <h3>Selling options and prices</h3>
      {summary.options.length === 0 && <p className="review-muted">No selling options yet.</p>}
      <ul className="review-options">
        {summary.options.map(option => <li key={option.id}>
          <div><strong>{option.label}</strong>
            <span className="review-muted">{option.size}{option.limit ? ` · ${option.limit}` : ""}</span></div>
          <div className="review-price"><strong>{option.price}</strong>
            {option.mrp && <span className="review-muted">MRP {option.mrp}</span>}</div>
        </li>)}
      </ul>
    </section>
    <section className="review-block">
      <h3>Photos and availability</h3>
      <dl className="review-lines">
        <div><dt>Photos</dt><dd>{summary.photos}</dd></div>
        <div><dt>Availability</dt><dd>{summary.selling}</dd></div>
      </dl>
    </section>
  </>;
}

function Changes({ draft, current }) {
  if (!current.data) return null;
  const list = changesFrom(draft, current.data);
  const stale = draft.status === "DRAFT" && current.data.item.contentVersion !== draft.baseContentVersion;
  return <section className="review-changes">
    <h3>What will change</h3>
    {stale && <Notice>The item was changed by someone else after you started this edit. Applying it will fail. Start a new edit from the item page.</Notice>}
    {list.length === 0 ? <p className="review-muted">No changes compared with what customers see now.</p>
      : <ul>{list.map(line => <li key={line}>{line}</li>)}</ul>}
  </section>;
}

function Finished({ storeId, draft }) {
  const result = useResource(() => catalogApi.finalizationResult(storeId, draft.id), `${storeId}:finalized:${draft.id}`);
  return <>
    <p className="review-done" role="status"><span aria-hidden="true">✓</span>
      {draft.purpose === "AMEND" ? "Done. The changes are now live in your catalog." : "Done. The item is in your catalog, turned off for now."}</p>
    {draft.purpose !== "AMEND" && <p className="review-muted">Next: open the item in Catalog, turn it on, and add stock if you track it.</p>}
    <details className="portal-technical"><summary>Technical details</summary>
      <Resource resource={result}>{receipt => <DataFields value={receipt} />}</Resource></details>
  </>;
}

export function CatalogReview({ storeId, draft, configuration, onRefresh, onStep }) {
  const command = useCatalogCommand(storeId, onRefresh);
  const amending = draft.purpose === "AMEND";
  const canPublish = configuration.canPublish && draft.status === "DRAFT";
  const current = useResource(() => amending ? catalogApi.read(storeId, draft.targetItemId) : Promise.resolve(null),
    `${storeId}:review-current:${draft.targetItemId ?? "new"}:${draft.version}`);
  const { rows, ready } = readiness(draft);
  const busy = command.busy || !!command.marker || command.conflicted;
  return <Card title="Review and finalize" description={amending
    ? "These changes will replace what customers see now. Your stock and the on/off setting stay as they are."
    : "Check everything below. The item is added to your catalog turned off. You turn it on and add stock afterwards."}>
    {draft.status === "FINALIZED" ? <Finished storeId={storeId} draft={draft} /> : <>
      <Checklist rows={rows} onStep={onStep} />
      {amending && <Changes draft={draft} current={current} />}
      <Summary draft={draft} categories={configuration.categories ?? []} />
      <details className="portal-technical"><summary>Technical details</summary>
        <DataFields value={{ purpose: draft.purpose, details: draft.details, catalog: draft.catalog, variants: draft.variants,
          selling: draft.selling, section: draft.section, version: draft.version }} /></details>
    </>}
    <CatalogCommandStatus command={command} />
    {canPublish && <div className="review-actions">
      <Button disabled={busy || !ready}
        onClick={() => command.run({ path: `/item-onboarding/${draft.id}/finalize`, body: { expectedVersion: draft.version }, targetId: draft.id, kind: "publish" })}>
        {amending ? "Apply changes" : "Add item to catalog"}</Button>
      {!ready && <p className="review-muted">Finish the steps marked ! above first.</p>}
    </div>}
    {!configuration.canPublish && draft.status === "DRAFT" &&
      <p className="review-muted">Only the shop Owner can add items or apply changes. Ask the Owner to open this draft and press the button.</p>}
  </Card>;
}
