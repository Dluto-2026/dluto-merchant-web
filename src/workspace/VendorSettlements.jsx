import React, { useCallback, useEffect, useState } from "react";
import { Button, Card, Field, Notice } from "../ui";
import { Facts, Resource, useResource } from "./shared";
import VendorStatement from "./VendorStatement";
import LedgerTransactions from "./LedgerTransactions";
import { money, orderTime, statementRangeError, vendorCommerce } from "./vendorCommerce";
import { averageOrder, filterOrders, orderEarningsCsv, payoutState, percentLabel, periodRange, shareBar } from "./settlementsView";

const PERIODS = [["week", "Last 7 days"], ["month", "This month"], ["lastMonth", "Last month"], ["custom", "Pick dates"]];
const FILTERS = [["ALL", "All orders"], ["REFUND", "With refunds"], ["PENDING", "Not paid out yet"]];
const todayInIndia = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const shortDay = value => new Date(`${value}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/**
 * The Settlements page: what the shop earned over a period (in total, by day and order by order), what it is owed now, and what was
 * paid out. Every figure comes from the shop's ledger, so it always agrees with the balance and the downloadable statement.
 */
export default function VendorSettlements({ store, onReport }) {
  const today = todayInIndia();
  // Opens on the last 7 days: "this month" is empty for the first days of every month, which looks like missing earnings.
  const [period, setPeriod] = useState("week");
  const [custom, setCustom] = useState({ from: `${today.slice(0, 7)}-01`, through: today });
  const range = period === "custom" ? custom : periodRange(period, today);
  const rangeError = period === "custom" ? statementRangeError(custom.from, custom.through, today) : "";
  const ledger = useResource(() => vendorCommerce.ledger(store.id), `settlements:${store.id}`);
  // Refresh reloads the whole page: the balance and payouts, the period's totals and its orders.
  const [stamp, setStamp] = useState(0);
  const refresh = () => { ledger.reload(); setStamp(value => value + 1); };

  if (ledger.error?.status === 404) {
    return <><Notice>Settlements are unavailable for this shop. Check your access or whether settlements are enabled.</Notice>
      <Button secondary onClick={ledger.reload}>Check again</Button></>;
  }
  return <>
    <Card title="Earnings" description="Choose a period. Dates use India Standard Time."
      action={<Button secondary onClick={refresh}>Refresh</Button>}>
      <div className="portal-earn-periods" role="group" aria-label="Period">
        {PERIODS.map(([id, label]) => <button key={id} type="button" className={period === id ? "on" : ""}
          aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</button>)}
      </div>
      {period === "custom" && <div className="portal-controls">
        <Field label="From" type="date" value={custom.from} max={custom.through} onChange={from => setCustom({ ...custom, from })} aria-required />
        <Field label="Through" type="date" value={custom.through} min={custom.from} max={today} onChange={through => setCustom({ ...custom, through })} aria-required />
      </div>}
      {rangeError && <p className="portal-form-error" role="status">{rangeError}</p>}
      {!rangeError && range && <Summary key={`${stamp}:${range.from}:${range.through}`} storeId={store.id} range={range} period={period} onPeriod={setPeriod} />}
    </Card>

    <Resource resource={ledger} name="settlements">{data => <Payouts store={store} ledger={data} onReport={onReport} />}</Resource>

    {!rangeError && range && <OrderEarnings key={`${stamp}:${range.from}:${range.through}`} storeId={store.id} range={range} />}

    <Resource resource={ledger} name="ledger entries">{data => <details className="portal-earn-ledger">
      <summary>Accounting ledger and statement</summary>
      <p className="portal-muted-note">The same money as above, as the raw ledger. Use it for your accountant.</p>
      <VendorStatement storeId={store.id} />
      <Card title="Recent transactions" description="Each order's sale and commission together. Debits are in red.">
        {data.entries.length === 0 ? <p>No ledger entries yet.</p> : <LedgerTransactions entries={data.entries} storeId={store.id} />}
      </Card>
    </details>}</Resource>
  </>;
}

function Summary({ storeId, range, period, onPeriod }) {
  const resource = useResource(() => vendorCommerce.earningsSummary(storeId, range), `earnings:${storeId}:${range.from}:${range.through}`);
  return <Resource resource={resource} name="your earnings">{summary => {
    const bar = shareBar(summary);
    const best = Math.max(1, ...summary.days.map(day => day.grossMinor));
    return <>
      <div className="portal-earn-tiles">
        <div className="portal-earn-tile lead"><small>You keep</small><strong>{money(summary.netEarningsMinor)}</strong>
          <span>after commission and refunds</span></div>
        <div className="portal-earn-tile"><small>Sales</small><strong>{money(summary.grossSalesMinor)}</strong>
          <span>{summary.orders} {summary.orders === 1 ? "order" : "orders"}{summary.orders > 0 ? ` · ${money(averageOrder(summary))} each` : ""}</span></div>
        <div className="portal-earn-tile"><small>Commission</small><strong className="debit">{summary.commissionMinor > 0 ? "−" : ""}{money(summary.commissionMinor)}</strong>
          <span>{percentLabel(summary.commissionBps)} of item sales</span></div>
        <div className="portal-earn-tile"><small>Refunds</small><strong className="debit">{summary.refundsMinor > 0 ? "−" : ""}{money(summary.refundsMinor)}</strong>
          <span>returned to customers</span></div>
        <div className="portal-earn-tile"><small>Paid to your bank</small><strong>{money(summary.paidOutMinor)}</strong>
          <span>in this period</span></div>
      </div>

      {bar.length > 0 && <div className="portal-earn-split">
        <div className="portal-earn-bar" role="img" aria-label={bar.map(part => `${part.label} ${part.percent} percent`).join(", ")}>
          {bar.map(part => <span key={part.key} className={`part ${part.key}`} style={{ width: `${part.percent}%` }} />)}
        </div>
        <ul>{bar.map(part => <li key={part.key}><i className={part.key} aria-hidden="true" />{part.label} <b>{part.percent}%</b> · {money(part.minor)}</li>)}</ul>
      </div>}

      {summary.days.length > 1 && <div className="portal-earn-days">
        <h3>Day by day</h3>
        <div className="portal-earn-chart" role="img" aria-label={`Sales for each of ${summary.days.length} days`}>
          {summary.days.map(day => <span key={day.date} className={day.orders === 0 ? "none" : ""}
            title={`${shortDay(day.date)}: ${day.orders} ${day.orders === 1 ? "order" : "orders"}, sales ${money(day.grossMinor)}, you keep ${money(day.netMinor)}`}>
            <i style={{ height: `${Math.max(day.orders ? 6 : 2, Math.round((day.grossMinor / best) * 100))}%` }}>
              <b style={{ height: `${day.grossMinor ? Math.round((day.netMinor / day.grossMinor) * 100) : 0}%` }} />
            </i>
            {summary.days.length <= 14 && <em>{new Date(`${day.date}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", timeZone: "UTC" })}</em>}
          </span>)}
        </div>
        <p className="portal-muted-note">The tall bar is sales; the darker part is what you keep.</p>
      </div>}
      {summary.orders === 0 && <div className="portal-earn-empty" role="status">
        <p>No orders were delivered from {shortDay(range.from)} to {shortDay(range.through)}. Earnings appear here once an order is delivered.</p>
        <div className="portal-earn-periods">
          {PERIODS.filter(([id]) => id !== "custom" && id !== period).map(([id, label]) =>
            <button key={id} type="button" onClick={() => onPeriod(id)}>Try {label.toLowerCase()}</button>)}
        </div>
      </div>}
    </>;
  }}</Resource>;
}

function Payouts({ store, ledger, onReport }) {
  return <Card title="Balance and payouts" description="Delivered orders are added to your balance. A payout sends the whole balance to your bank.">
    <div className="portal-earn-balance">
      <div><small>Owed to you now</small><strong className="portal-balance">{money(ledger.balanceMinor)}</strong>
        <span>{ledger.balanceMinor > 0 ? "It goes out in the next payout." : "Nothing waiting for a payout."}</span></div>
    </div>
    {ledger.payouts.length === 0 ? <p className="portal-muted-note">No payouts yet. Your first one is created when a payout run is made.</p> : <ul className="portal-activity">
      {ledger.payouts.map(payout => <li key={payout.payoutId} className="portal-activity-stack">
        <div className="portal-activity-row">
          <div><strong>{money(payout.amountMinor)}</strong><time dateTime={payout.paidAt ?? payout.createdAt}>
            {payout.paidAt ? `Paid ${orderTime(payout.paidAt)}` : `Created ${orderTime(payout.createdAt)}`} · batch {payout.batchKey}</time></div>
          <span className={`portal-chip portal-chip-${payout.status === "PAID" ? "green" : "amber"}`}>
            {payout.status === "PAID" ? "Paid" : "Transfer pending"}</span>
        </div>
        <details className="portal-technical"><summary>Payout details</summary>
          <Facts values={{ "Payout ID": payout.payoutId, Batch: payout.batchKey, Created: orderTime(payout.createdAt),
            ...(store.role === "OWNER" && payout.paymentReference ? { "Bank reference": payout.paymentReference } : {}) }} />
          {store.role === "OWNER" && <Button secondary onClick={() => onReport(payout.payoutId)}>Report payout issue</Button>}
        </details>
      </li>)}
    </ul>}
  </Card>;
}

function OrderEarnings({ storeId, range }) {
  const [state, setState] = useState({ orders: [], page: 0, more: false, loading: true, error: null });
  const [filter, setFilter] = useState("ALL");
  const load = useCallback(page => {
    setState(previous => ({ ...previous, loading: true, error: null }));
    vendorCommerce.orderEarnings(storeId, range, page)
      .then(result => setState(previous => ({ orders: page === 0 ? result.orders : [...previous.orders, ...result.orders], page, more: result.hasMore, loading: false, error: null })))
      .catch(error => setState(previous => ({ ...previous, loading: false, error })));
  }, [storeId, range.from, range.through]);
  useEffect(() => { load(0); }, [load]);

  const shown = filterOrders(state.orders, filter);
  return <Card title="Order-wise earnings" description="Every delivered order: what the items sold for, the commission taken, and what you receive."
    action={state.orders.length > 0 && <Button secondary onClick={() => download(state.orders, range)}>Download CSV</Button>}>
    <div className="portal-earn-periods" role="group" aria-label="Filter orders">
      {FILTERS.map(([id, label]) => <button key={id} type="button" className={filter === id ? "on" : ""} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
    </div>
    {state.error && <p className="portal-form-error" role="alert">{state.error.message ?? "Couldn’t load orders."} <Button secondary onClick={() => load(state.page)}>Retry</Button></p>}
    {!state.loading && !state.error && state.orders.length === 0 && <p className="portal-muted-note">No delivered orders in this period.</p>}
    {!state.loading && state.orders.length > 0 && shown.length === 0 && <p className="portal-muted-note">No orders match this filter.</p>}
    <ul className="portal-earn-orders">
      {shown.map(order => <li key={order.subOrderId}><OrderRow order={order} /></li>)}
    </ul>
    {state.loading && <p role="status">Loading orders…</p>}
    {state.more && !state.loading && <Button secondary onClick={() => load(state.page + 1)}>Show more orders</Button>}
  </Card>;
}

function OrderRow({ order }) {
  const status = payoutState(order.payout);
  return <details className="portal-earn-order">
    <summary>
      <span className="who"><strong>Order #{order.orderTag}</strong>
        <time dateTime={order.soldAt}>{orderTime(order.soldAt)}</time>
        <small>{order.itemCount} {order.itemCount === 1 ? "item" : "items"}</small></span>
      <span className="money"><strong>{money(order.netMinor)}</strong>
        <span className={`portal-chip portal-chip-${status.tone}`}>{status.label}</span></span>
    </summary>
    <div className="portal-earn-detail">
      <ul className="lines">
        {order.lines.map((line, index) => <li key={index}><span>{line.quantity} × {line.name}{line.variant ? ` (${line.variant})` : ""}</span><span>{money(line.totalMinor)}</span></li>)}
      </ul>
      <dl className="sums">
        <dt>Items total</dt><dd>{money(order.salesMinor)}</dd>
        <dt>Commission ({percentLabel(order.commissionBps)})</dt><dd className="minus">−{money(order.commissionMinor)}</dd>
        {order.refundMinor > 0 && <><dt>Refunded to the customer</dt><dd className="minus">−{money(order.refundMinor)}</dd></>}
        <dt className="total">You receive</dt><dd className="total">{money(order.netMinor)}</dd>
      </dl>
      {order.payoutBatch && <p className="portal-muted-note">Included in payout batch {order.payoutBatch}.</p>}
    </div>
  </details>;
}

function download(orders, range) {
  const url = URL.createObjectURL(new Blob([orderEarningsCsv(orders)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `order-earnings-${range.from}-${range.through}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
