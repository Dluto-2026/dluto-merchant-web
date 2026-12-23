import React, { useEffect, useState } from "react";
import { Button, Icon } from "../ui";
import { itemApi } from "./itemsApi";
import { catalogApi } from "./catalogApi";
import { vendorCommerce } from "./vendorCommerce";
import { useAction } from "./shared";
import { stockHealth } from "./stockBalance";
import { splitDrafts } from "./pendingChanges";
import { changesTile, openItemsTab, ordersTile, pausedState, salesTile, statusCard, stockTile } from "./homeView";
import { orderTime } from "./vendorCommerce";

const POLL_MS = 10_000;
const todayInIndia = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

// Loads one value; a failed load hides that tile instead of breaking the screen. Optionally refreshes on a timer.
function useTile(load, key, every) {
  const [value, setValue] = useState(null);
  useEffect(() => {
    let active = true;
    const run = () => Promise.resolve().then(load).then(next => active && setValue(next)).catch(() => active && setValue(null));
    run();
    const timer = every ? window.setInterval(() => document.visibilityState === "visible" && run(), every) : null;
    return () => { active = false; if (timer) window.clearInterval(timer); };
  }, [key]);
  return value;
}

function Tile({ tile, onClick }) {
  return <button type="button" className={`home-tile tone-${tile.tone}`} onClick={onClick}>
    <strong className="home-tile-value">{tile.value}</strong>
    <span className="home-tile-label">{tile.label}</span>
    {tile.note && <span className="home-tile-note">{tile.note}</span>}
    <span className="home-tile-action">{tile.action} <Icon name="arrow" size={15} /></span>
  </button>;
}

export function StatusCard({ shop, canReopen, onReopen, paused, onResume }) {
  const base = statusCard(shop);
  const card = paused && base.tone === "open"
    ? { tone: "paused", title: "New orders are paused", detail: `Customers can't order until ${orderTime(paused.until)}.` } : base;
  const action = useAction();
  return <section className={`home-status tone-${card.tone}`} aria-live="polite">
    <span className="home-status-dot" aria-hidden="true" />
    <div><strong>{card.title}</strong><p>{card.detail}</p></div>
    {card.reopen && canReopen && <Button loading={action.busy} onClick={() => action.run(onReopen)}>Reopen shop</Button>}
    {card.tone === "paused" && paused.canPause && <Button loading={action.busy} onClick={() => action.run(onResume)}>Resume orders</Button>}
    {action.error && <p className="home-status-error" role="alert">That did not work. Please try again.</p>}
  </section>;
}

export default function ShopHome({ shop, onPortal, onReopen }) {
  const canPublish = shop.role === "OWNER";
  const [tick, setTick] = useState(0);
  const orders = useTile(() => vendorCommerce.alerts(shop.id, false), `orders:${shop.id}`, POLL_MS);
  const sales = useTile(() => { const today = todayInIndia(); return vendorCommerce.earningsSummary(shop.id, { from: today, through: today }); }, `sales:${shop.id}`, 60_000);
  const changes = useTile(async () => splitDrafts((await itemApi.list(shop.id, { page: 0, status: "DRAFT", q: "" })).items).pending.length, `changes:${shop.id}`, 60_000);
  const low = useTile(async () => (await catalogApi.stocks(shop.id, 0, true)).items.filter(pool => ["amber", "red"].includes(stockHealth(pool).tone)).length, `stock:${shop.id}`, 60_000);
  const capacity = useTile(() => vendorCommerce.capacity(shop.id), `capacity:${shop.id}:${tick}`, 30_000);
  const paused = pausedState(capacity);
  const resume = async () => { await vendorCommerce.updateCapacity(shop.id, { expectedVersion: paused.version, pauseMinutes: 0 }); setTick(value => value + 1); };
  return <>
    <StatusCard shop={shop} canReopen={shop.capabilities?.includes("REOPEN_SHOP")} onReopen={onReopen} paused={paused} onResume={resume} />
    <div className="home-tiles">
      {orders && <Tile tile={ordersTile(orders.waiting)} onClick={() => onPortal("orders")} />}
      {sales && <Tile tile={salesTile(sales)} onClick={() => onPortal("settlements")} />}
      {changes !== null && <Tile tile={changesTile(changes, canPublish)} onClick={() => { openItemsTab(sessionStorage, "drafts"); onPortal("items"); }} />}
      {low !== null && <Tile tile={stockTile(low)} onClick={() => { openItemsTab(sessionStorage, "stock"); onPortal("items"); }} />}
    </div>
    <div className="home-actions" role="group" aria-label="Quick actions">
      {[["Orders", "document", "orders"], ["Items", "image", "items"], ["Pause orders", "clock", "capacity"], ["Earnings", "arrow", "settlements"]]
        .map(([label, icon, view]) => <button key={view} type="button" onClick={() => onPortal(view)}>
          <Icon name={icon} size={22} /><span>{label}</span></button>)}
    </div>
  </>;
}
