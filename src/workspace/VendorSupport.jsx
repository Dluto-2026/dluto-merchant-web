import React, { useState } from "react";
import { requestKey } from "../api";
import { Button, Card, ErrorBanner, Field, Notice } from "../ui";
import { Facts, Resource, Select, useAction, useResource } from "./shared";
import { money, orderTime, vendorCommerce } from "./vendorCommerce";
import { supportOptions } from "./supportOptions";

const kinds = { PICKUP: "Pickup", ORDER_REFUND: "Order or refund", PAYOUT: "Payout" };
const isUuid = value => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value.trim());

export default function VendorSupport({ store, initialKind = "PICKUP", initialReference = "" }) {
  const [page, setPage] = useState(0);
  const resource = useResource(() => vendorCommerce.cases(store.id, page), `cases:${store.id}:${page}`);
  if (resource.error?.status === 404) {
    return <Notice>Vendor support is unavailable for this shop.</Notice>;
  }
  return <div className="portal-panel-grid portal-panel-wide">
    <OpenCase store={store} initialKind={initialKind} initialReference={initialReference}
      onOpen={() => { setPage(0); resource.reload(); }} />
    <CaseList resource={resource} page={page} setPage={setPage} />
  </div>;
}

function OpenCase({ store, initialKind, initialReference, onOpen }) {
  const [kind, setKind] = useState(initialKind === "PAYOUT" && store.role !== "OWNER" ? "PICKUP" : initialKind);
  const [reference, setReference] = useState(initialReference);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState("");
  const action = useAction();
  const lists = useResource(() => kind === "PAYOUT"
    ? vendorCommerce.ledger(store.id).then(ledger => ({ payouts: ledger.payouts ?? [] }))
    : Promise.all([vendorCommerce.inbox(store.id, "OPEN"), vendorCommerce.history(store.id, 0)])
        .then(([live, past]) => ({ live: live.subOrders ?? [], history: past.subOrders ?? [] })),
    `support-refs:${store.id}:${kind}`);
  const options = supportOptions(kind, lists.data ?? {}, reference.trim(), { money, time: orderTime });
  function submit(event) {
    event.preventDefault();
    if (!isUuid(reference) || !message.trim()) return;
    const input = pending ?? { id: requestKey(), body: { kind, referenceId: reference.trim(), message: message.trim() } };
    action.run(async () => {
      setPending(input);
      setNotice("");
      try {
        const saved = await vendorCommerce.openCase(store.id, input.id, input.body);
        setPending(null);
        setMessage("");
        setNotice("Your case is opened. We will look into it and write back here.");
        onOpen();
      } catch (error) {
        if (error.status >= 400 && error.status < 500) setPending(null);
        throw error;
      }
    });
  }
  return <Card title="Open a support case" description="Tell us what went wrong. Pick the order or payout it is about.">
    <ErrorBanner error={action.error} />
    {notice && <p role="status" className="item-success">{notice}</p>}
    {pending && !action.busy && <Notice>The case is unconfirmed. Retry the same request to check whether it was opened.</Notice>}
    <form onSubmit={submit}>
      <fieldset disabled={Boolean(pending) || action.busy}>
        <Select label="What is it about?" value={kind} onChange={value => { setKind(value); setReference(""); }}>
          {Object.entries(kinds).filter(([value]) => value !== "PAYOUT" || store.role === "OWNER")
            .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
        <Select label={kind === "PAYOUT" ? "Which payout?" : "Which order?"} value={reference} onChange={setReference}>
          <option value="">{lists.data ? (options.length ? "Choose one…" : kind === "PAYOUT" ? "No payouts yet" : "No recent orders") : "Loading…"}</option>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
        <details className="form-more"><summary>Have a reference number? Type it instead</summary>
          <Field label="Reference number" autoComplete="off" spellCheck={false} value={reference} onChange={setReference} maxLength={36} />
        </details>
        <label className="field">
          <span>What happened?</span>
          <textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={1000} rows={4} />
        </label>
      </fieldset>
      <Button type="submit" loading={action.busy} disabled={!isUuid(reference) || !message.trim()}>
        {pending ? "Retry same request" : "Open case"}
      </Button>
    </form>
  </Card>;
}

export function AdminVendorSupport() {
  const [page, setPage] = useState(0);
  const resource = useResource(() => vendorCommerce.adminCases(page), `admin-vendor-cases:${page}`);
  return <CaseList resource={resource} page={page} setPage={setPage} admin />;
}

function CaseList({ resource, page, setPage, admin = false }) {
  return <Card title={admin ? "Open vendor cases" : "Your shop’s cases"}
    action={<Button secondary onClick={resource.reload}>Refresh cases</Button>}>
    <Resource resource={resource}>{data => <>
      {!data.entries.length && <div className="portal-empty"><h3>No cases on this page</h3>
        <p>{admin ? "New vendor cases appear here." : "Cases and their resolutions appear here after you submit them."}</p></div>}
      <ul className="portal-activity">
        {data.entries.map(entry => <li key={entry.id} className="portal-activity-stack">
          <div className="portal-activity-row">
            <div><strong>{kinds[entry.kind]}</strong><time dateTime={entry.createdAt}>{orderTime(entry.createdAt)}</time></div>
            <span className={`portal-chip portal-chip-${entry.resolvedAt ? "green" : "amber"}`}>{entry.resolvedAt ? "Resolved" : "Open"}</span>
          </div>
          <p className="portal-copy">{entry.message}</p>
          {entry.resolvedAt && <div className="portal-case-resolution"><strong>Resolution</strong><p>{entry.resolution}</p>
            <time dateTime={entry.resolvedAt}>{orderTime(entry.resolvedAt)}</time></div>}
          <details className="portal-technical"><summary>Case references</summary>
            <Facts values={{ Case: entry.id, Reference: entry.referenceId, ...(admin ? { Shop: entry.shopId } : {}) }} />
          </details>
          {admin && <ResolveCase id={entry.id} onResolved={() => { setPage(0); resource.reload(); }} />}
        </li>)}
      </ul>
      {(page > 0 || data.hasMore) && <div className="workspace-actions">
        <Button secondary disabled={page === 0} onClick={() => setPage(page - 1)}>Previous page</Button>
        <span>Page {page + 1}</span>
        <Button secondary disabled={!data.hasMore} onClick={() => setPage(page + 1)}>Next page</Button>
      </div>}
    </>}</Resource>
  </Card>;
}

function ResolveCase({ id, onResolved }) {
  const [text, setText] = useState("");
  const action = useAction();
  return <form onSubmit={event => {
    event.preventDefault();
    action.run(async () => {
      await vendorCommerce.resolveCase(id, text.trim());
      onResolved();
    });
  }}>
    <ErrorBanner error={action.error} />
    <label className="field"><span>Resolution</span>
      <textarea value={text} onChange={event => setText(event.target.value)} maxLength={1000} rows={3} />
    </label>
    <Button type="submit" disabled={!text.trim()} loading={action.busy}>Resolve case</Button>
  </form>;
}
