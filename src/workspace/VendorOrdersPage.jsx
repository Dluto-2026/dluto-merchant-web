import React, { useEffect, useRef, useState } from "react";
import { Button, ErrorBanner, Icon, Notice } from "../ui";
import { HistoryRow, NewOrderCard, PreparingCard, ReadyCard } from "./OrderCards";
import { actionsFor, money, orderState, reconciliation, vendorCommerce } from "./vendorCommerce";
import { historyFilter, historyTotals, liveSections, newOrderIds } from "./ordersView";
import { playChime, rememberSound, soundWasOn } from "./orderSound";

const POLL_MS = 10_000;
const BASE_TITLE = typeof document === "undefined" ? "" : document.title;
const OUTCOMES = [["ALL", "All"], ["DONE", "Went through"], ["NOT_DONE", "Rejected or cancelled"]];

export default function OrdersPage({ storeId, onReport, onDecision }) {
  const [view, setView] = useState("LIVE");
  const [page, setPage] = useState(0);
  const [revision, reload] = useState(0);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);
  const active = useRef(false);
  const commandInFlight = useRef(false);
  const readGeneration = useRef(0);
  const scope = `${view}:${page}:${revision}`;
  const current = result?.scope === scope ? result : null;

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useEffect(() => {
    let live = true;
    let reading = false;
    async function read() {
      if (reading || commandInFlight.current) return;
      reading = true;
      const generation = ++readGeneration.current;
      try {
        const payload = view === "HISTORY"
          ? await vendorCommerce.history(storeId, page)
          : await vendorCommerce.inbox(storeId, "OPEN");
        if (live && generation === readGeneration.current) setResult({ scope, payload, readAt: new Date() });
      } catch (failure) {
        if (live && generation === readGeneration.current) setResult({ scope, error: failure });
      } finally {
        reading = false;
      }
    }
    read();
    const readIfVisible = () => { if (document.visibilityState === "visible") read(); };
    const timer = view === "HISTORY" ? null : window.setInterval(readIfVisible, POLL_MS);
    document.addEventListener("visibilitychange", readIfVisible);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", readIfVisible);
      if (timer !== null) window.clearInterval(timer);
    };
  }, [storeId, view, page, scope]);

  function refresh() {
    reload(value => value + 1);
  }

  async function checkOrder(command) {
    try {
      const latest = await vendorCommerce.detail(storeId, command.id);
      if (!active.current) return;
      const state = reconciliation(command.action, latest.state);
      setPending(null);
      if (state === "changed") {
        setError(null);
        if (command.action === "accept" || command.action === "reject") onDecision();
      }
      setNotice(state === "unchanged"
        ? `The order is still ${orderState(latest.state).toLowerCase()}. Review it before trying again.`
        : `The order is now ${orderState(latest.state).toLowerCase()}.`);
    } catch (failure) {
      if (active.current) {
        setPending(command);
        setError(failure);
      }
    }
  }

  async function updateOrder(order, action, body) {
    if (commandInFlight.current || pending || !actionsFor(order).includes(action)) return;
    commandInFlight.current = true;
    ++readGeneration.current;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const updated = await vendorCommerce.command(storeId, order.subOrderId, action, body);
      if (active.current && (action === "accept" || action === "reject")) onDecision();
      if (active.current) setNotice(`Order updated to ${orderState(updated.state).toLowerCase()}.`);
    } catch (failure) {
      if (active.current) {
        setError(failure);
        await checkOrder({ id: order.subOrderId, action });
      }
    } finally {
      commandInFlight.current = false;
      if (active.current) {
        setBusy(false);
        refresh();
      }
    }
  }

  async function recheck() {
    if (commandInFlight.current || !pending) return;
    commandInFlight.current = true;
    ++readGeneration.current;
    setBusy(true);
    setError(null);
    try {
      await checkOrder(pending);
    } finally {
      commandInFlight.current = false;
      if (active.current) {
        setBusy(false);
        refresh();
      }
    }
  }

  // A clock for the countdowns and prep bars: it ticks only while the live board is showing.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (view !== "LIVE") return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [view]);

  // A chime and a tab title for orders that just arrived. The first read only learns what is already waiting.
  const [soundOn, setSoundOn] = useState(soundWasOn);
  const seen = useRef(null);
  const orders = current?.payload?.subOrders;
  const sections = liveSections(view === "LIVE" ? orders : []);
  useEffect(() => {
    if (view !== "LIVE" || !orders) return;
    if (seen.current !== null && newOrderIds(seen.current, orders).length > 0 && soundOn) playChime();
    seen.current = orders.filter(order => order.state === "PLACED").map(order => order.subOrderId);
  }, [orders, view, soundOn]);
  useEffect(() => {
    document.title = sections.fresh.length > 0 ? `(${sections.fresh.length}) New order · ${BASE_TITLE}` : BASE_TITLE;
    return () => { document.title = BASE_TITLE; };
  }, [sections.fresh.length]);

  const [outcome, setOutcome] = useState("ALL");
  const [query, setQuery] = useState("");
  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    rememberSound(next);
    if (next) playChime();
  }

  const disabled = busy || Boolean(pending);
  const prep = current?.payload?.suggestedPrepMinutes ?? 15;
  const live = view === "LIVE";
  const quiet = live && orders && sections.fresh.length + sections.preparing.length + sections.ready.length === 0;
  const shown = view === "HISTORY" && orders ? historyFilter(orders, outcome, query) : [];
  const totals = historyTotals(orders);

  return (
    <>
      <div className="ord-bar">
        <div role="group" aria-label="Orders view" className="portal-segments">
          <button type="button" disabled={busy} aria-pressed={live} onClick={() => { setView("LIVE"); setPage(0); }}>
            Live orders{live && orders && sections.fresh.length > 0 ? <span className="ord-count">{sections.fresh.length}</span> : null}</button>
          <button type="button" disabled={busy} aria-pressed={!live} onClick={() => { setView("HISTORY"); setPage(0); }}>History</button>
        </div>
        <div className="ord-bar-end">
          {live && <button type="button" className={`ord-sound${soundOn ? " on" : ""}`} aria-pressed={soundOn} onClick={toggleSound}>
            <Icon name="bell" size={16} /> {soundOn ? "Sound on" : "Turn on sound alerts"}</button>}
          {current?.readAt && <small>Updated {current.readAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" })}</small>}
          <Button secondary disabled={busy} onClick={refresh}>Refresh</Button>
        </div>
      </div>
      <ErrorBanner error={error} />
      {notice && <p className="item-success" role="status">{notice}</p>}
      {live && orders?.length === 50 && <Notice>This view shows up to 50 orders. Decide on the new ones first.</Notice>}
      {pending && (
        <Notice>
          The last update is unconfirmed. Check the order before submitting another update.{" "}
          <Button secondary loading={busy} onClick={recheck}>Check order status</Button>
        </Notice>
      )}
      {!current && <div className="portal-loading" role="status">Loading orders…</div>}
      {current?.error?.status === 404
        ? <Notice>Orders are unavailable for this shop. Check your access or whether order fulfilment is enabled.</Notice>
        : <ErrorBanner error={current?.error} />}

      {live && orders && <>
        {quiet && <div className="portal-empty">
          <span><Icon name="document" size={25} /></span>
          <h2>You’re all caught up</h2><p>New paid orders appear here with a countdown. Keep this page open while you’re working.</p>
        </div>}
        {sections.fresh.length > 0 && <section className="ord-section" aria-label="New orders">
          <h2>New orders <span className="ord-count">{sections.fresh.length}</span><small>Accept or reject before the timer ends</small></h2>
          <div className="ord-grid">{sections.fresh.map(order => <NewOrderCard key={order.subOrderId} order={order} now={now} disabled={disabled} suggestedPrep={prep} onCommand={updateOrder} />)}</div>
        </section>}
        {sections.preparing.length > 0 && <section className="ord-section" aria-label="Orders in preparation">
          <h2>Preparing <span className="ord-count calm">{sections.preparing.length}</span><small>Mark each ready when it is packed</small></h2>
          <div className="ord-grid">{sections.preparing.map(order => <PreparingCard key={order.subOrderId} order={order} now={now} disabled={disabled} onCommand={updateOrder} onReport={onReport} />)}</div>
        </section>}
        {sections.ready.length > 0 && <section className="ord-section" aria-label="Orders ready for pickup">
          <h2>Ready for pickup <span className="ord-count calm">{sections.ready.length}</span><small>Waiting for the rider</small></h2>
          <div className="ord-grid">{sections.ready.map(order => <ReadyCard key={order.subOrderId} order={order} disabled={disabled} onReport={onReport} />)}</div>
        </section>}
      </>}

      {!live && orders && <>
        <div className="ord-history-top">
          <div className="ord-totals" aria-label="This page of history">
            <div><small>Went through</small><strong>{totals.done}</strong></div>
            <div><small>Items sold</small><strong>{money(totals.valueMinor)}</strong></div>
            <div><small>Rejected or cancelled</small><strong>{totals.notDone}</strong></div>
          </div>
          <div className="ord-history-tools">
            <div role="group" aria-label="Outcome" className="portal-segments">
              {OUTCOMES.map(([value, label]) => <button key={value} type="button" aria-pressed={outcome === value} onClick={() => setOutcome(value)}>{label}</button>)}
            </div>
            <input type="search" className="ord-search" aria-label="Search orders" placeholder="Search by order number or item" value={query} onChange={event => setQuery(event.target.value)} />
          </div>
        </div>
        {orders.length === 0 && <div className="portal-empty"><span><Icon name="document" size={25} /></span><h2>No order history yet</h2><p>Picked-up, delivered, cancelled and refunded orders appear here.</p></div>}
        {orders.length > 0 && shown.length === 0 && <p className="portal-muted-note">No orders on this page match. Try another filter or page.</p>}
        <div className="ord-history">{shown.map(order => <HistoryRow key={order.subOrderId} order={order} disabled={disabled} onReport={onReport} />)}</div>
        {(page > 0 || current.payload.hasMore) && (
          <div className="workspace-actions">
            <Button secondary disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous page</Button>
            <span>Page {page + 1}</span>
            <Button secondary disabled={!current.payload.hasMore} onClick={() => setPage(value => value + 1)}>Next page</Button>
          </div>
        )}
      </>}
    </>
  );
}
