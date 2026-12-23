import React, { useState } from "react";
import { Button, Icon } from "../ui";
import { Facts } from "./shared";
import { actionsFor, money, orderState, orderTime, prepTime, rejectReasons } from "./vendorCommerce";
import { PREP_CHOICES, countdownClock, itemCount, itemsSummary, orderTag, prepProgress, secondsLeft, urgency } from "./ordersView";

const pickupLabels = {
  AWAITING_ASSIGNMENT: "Waiting for a rider", RIDER_ASSIGNED: "Rider assigned: hand the order over when they arrive",
  PICKED_UP: "Collected from your shop", DELIVERED: "Delivered",
};
const commandLabels = { preparing: "Start preparing", ready: "Mark ready for pickup" };
const closedReasons = { MERCHANT_TIMEOUT: "Decision window expired", CUSTOMER_CANCELLED: "Cancelled by the customer" };

export function Lines({ order }) {
  return <ul className="ord-lines" aria-label="Order items">
    {order.lines.map(line => <li key={line.lineId}>
      <span className="qty">{line.quantity}×</span>
      <span className="what"><strong>{line.name}</strong>{line.variantLabel && <small>{line.variantLabel}</small>}<Options line={line} /></span>
      <span className="price">{money(line.lineTotalMinor)}</span>
    </li>)}
  </ul>;
}

function Options({ line }) {
  const options = line.selectedOptions?.length ? line.selectedOptions.map(({ name, quantity }) => `${quantity} × ${name}`) : line.options ?? [];
  return options.length > 0 ? <small className="opts">{options.join(", ")}</small> : null;
}

function Notes({ order }) {
  return <>
    {order.note && <p className="ord-note"><Icon name="info" size={16} /><span><strong>Customer’s note:</strong> {order.note}</span></p>}
    {order.cutleryRequested && <p className="ord-flag">Cutlery requested</p>}
  </>;
}

function Support({ order, disabled, onReport }) {
  return <details className="ord-more">
    <summary>Order details and help</summary>
    <Facts values={{ "Order number": `#${orderTag(order.orderId)}`,
      "Items total": money(order.itemsSubtotalMinor), "Your share of the order": money(order.totalMinor),
      ...(order.acceptedAt ? { Accepted: orderTime(order.acceptedAt) } : {}), ...(order.readyAt ? { Ready: orderTime(order.readyAt) } : {}) }} />
    <details className="portal-technical"><summary>Technical details</summary>
      <Facts values={{ "Order ID": order.orderId, "Shop order ID": order.subOrderId }} /></details>
    <div className="workspace-actions">
      {order.state === "READY_FOR_PICKUP" && <Button secondary disabled={disabled} onClick={() => onReport("support-pickup", order.subOrderId)}>Report pickup issue</Button>}
      <Button secondary disabled={disabled} onClick={() => onReport("support-order", order.subOrderId)}>Report order or refund issue</Button>
    </div>
  </details>;
}

/** An order waiting for the shop's decision: a countdown, what was ordered, how long it will take, and accept or reject. */
export function NewOrderCard({ order, now, disabled, suggestedPrep = 15, onCommand }) {
  const [prep, setPrep] = useState(suggestedPrep);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const left = secondsLeft(order.decisionDeadline, now);
  const tone = urgency(left);
  const actions = actionsFor(order, now);
  const valid = prepTime(String(prep)) !== null;
  return <article className={`ord-card fresh ${tone}`} aria-label={`New order ${orderTag(order.orderId)}`}>
    <header>
      <div><small>New order</small><strong>#{orderTag(order.orderId)}</strong></div>
      {left !== null && <span className={`ord-timer ${tone}`} role="timer" aria-label={`${left} seconds left to decide`}>
        <Icon name="clock" size={16} /> {countdownClock(left)} <small>to decide</small></span>}
    </header>
    <Lines order={order} />
    <Notes order={order} />
    <div className="ord-total"><span>{itemCount(order)} {itemCount(order) === 1 ? "item" : "items"}</span><strong>{money(order.itemsSubtotalMinor)}</strong></div>
    {actions.length === 0 ? <p className="ord-expired" role="status">The decision window has ended. The order is being closed; refresh to see its status.</p> : <fieldset disabled={disabled} className="ord-decide">
      {!rejecting ? <>
        <div className="ord-prep">
          <span id={`prep-${order.subOrderId}`}>Ready in</span>
          <div role="group" aria-labelledby={`prep-${order.subOrderId}`}>
            {PREP_CHOICES.map(minutes => <button key={minutes} type="button" className={prep === minutes ? "on" : ""} aria-pressed={prep === minutes} onClick={() => setPrep(minutes)}>{minutes} min</button>)}
          </div>
          <div className="step">
            <button type="button" aria-label="5 minutes less" onClick={() => setPrep(value => Math.max(1, Number(value) - 5))}>−</button>
            <input aria-label="Prep time in minutes" inputMode="numeric" value={prep} onChange={event => setPrep(event.target.value.replace(/\D/g, "").slice(0, 3))} />
            <button type="button" aria-label="5 minutes more" onClick={() => setPrep(value => Math.min(240, Number(value) + 5))}>+</button>
          </div>
        </div>
        <div className="ord-buttons">
          <button type="button" className="ord-reject" onClick={() => setRejecting(true)}>Reject</button>
          <button type="button" className="ord-accept" disabled={!valid} onClick={() => onCommand(order, "accept", { prepMinutes: prepTime(String(prep)) })}>
            Accept · {valid ? prep : "?"} min</button>
        </div>
      </> : <div className="ord-reasons">
        <strong>Why are you rejecting this order?</strong>
        <div role="group" aria-label="Rejection reason">
          {Object.entries(rejectReasons).map(([value, label]) => <button key={value} type="button" className={reason === value ? "on" : ""} aria-pressed={reason === value} onClick={() => setReason(value)}>{label}</button>)}
        </div>
        <p>The customer is refunded in full for this order.</p>
        <div className="ord-buttons">
          <button type="button" className="ord-back" onClick={() => { setRejecting(false); setReason(""); }}>Keep order</button>
          <button type="button" className="ord-reject solid" disabled={!reason} onClick={() => onCommand(order, "reject", { reasonCode: reason })}>Reject and refund</button>
        </div>
      </div>}
    </fieldset>}
  </article>;
}

/** An accepted order: how far through its prep time it is, what to cook, and the button for the next step. */
export function PreparingCard({ order, now, disabled, onCommand, onReport }) {
  const progress = prepProgress(order, now);
  const actions = actionsFor(order, now).filter(action => action in commandLabels);
  return <article className={`ord-card prep${progress?.overdue ? " late" : ""}`} aria-label={`Order ${orderTag(order.orderId)} in preparation`}>
    <header>
      <div><small>{orderState(order.state)}</small><strong>#{orderTag(order.orderId)}</strong></div>
      {progress && <span className={`ord-timer ${progress.overdue ? "critical" : "calm"}`}>
        <Icon name="clock" size={16} /> {progress.overdue ? `${progress.lateMinutes} min late` : `${progress.minutesLeft} min left`}</span>}
    </header>
    {progress && <div className="ord-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} aria-label="Prep time used">
      <span style={{ width: `${progress.percent}%` }} />
      <small>Ready by {orderTime(progress.readyBy)?.replace(/^.*?,\s*/, "")}</small></div>}
    <Lines order={order} />
    <Notes order={order} />
    {actions.map(action => <button key={action} type="button" className="ord-primary" disabled={disabled} onClick={() => onCommand(order, action)}>{commandLabels[action]}</button>)}
    <Support order={order} disabled={disabled} onReport={onReport} />
  </article>;
}

/** An order ready for the rider: who is coming and a short reminder of what is in the bag. */
export function ReadyCard({ order, disabled, onReport }) {
  return <article className="ord-card ready" aria-label={`Order ${orderTag(order.orderId)} ready for pickup`}>
    <header>
      <div><small>Ready for pickup</small><strong>#{orderTag(order.orderId)}</strong></div>
      <span className="ord-timer calm">{itemCount(order)} {itemCount(order) === 1 ? "item" : "items"}</span>
    </header>
    <p className="ord-pickup">{pickupLabels[order.pickupStatus] ?? order.pickupStatus}</p>
    <details className="ord-bag"><summary>What is in the bag</summary><Lines order={order} /><Notes order={order} /></details>
    <Support order={order} disabled={disabled} onReport={onReport} />
  </article>;
}

/** One order in the history: a line you can open for its items and details. */
export function HistoryRow({ order, disabled, onReport }) {
  const tone = ["DELIVERED", "PICKED_UP"].includes(order.state) ? "green" : "neutral";
  const why = order.decisionReason && (rejectReasons[order.decisionReason] ?? closedReasons[order.decisionReason] ?? order.decisionReason);
  return <details className="ord-history-row">
    <summary>
      <span className="who"><strong>#{orderTag(order.orderId)}</strong><small>{itemsSummary(order)}</small></span>
      <span className="end"><strong>{money(order.itemsSubtotalMinor)}</strong><span className={`portal-chip portal-chip-${tone}`}>{orderState(order.state)}</span></span>
    </summary>
    <div className="ord-history-body">
      {why && <p className="ord-flag">{why}</p>}
      <Lines order={order} />
      <Notes order={order} />
      <Support order={order} disabled={disabled} onReport={onReport} />
    </div>
  </details>;
}
