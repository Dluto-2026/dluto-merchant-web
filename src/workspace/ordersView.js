// Pure helpers for the vendor Orders page: the order's short name, the decision countdown, how far an order is through its prep time,
// which section of the live board it belongs in, and the history's filters. Nothing here reads the clock: callers pass `now`.

export const PREP_CHOICES = [10, 15, 20, 30, 45];

/** The short name of an order, the same four characters the customer and the rider see (#C29F). */
export function orderTag(orderId) {
  return String(orderId ?? "").replaceAll("-", "").slice(-4).toUpperCase();
}

/** Whole seconds until `iso`, never below zero; null when it is missing or unreadable. */
export function secondsLeft(iso, now) {
  const end = Date.parse(iso);
  return Number.isNaN(end) ? null : Math.max(0, Math.ceil((end - now) / 1000));
}

/** "04:32" for a countdown; hours are not needed for a decision window. */
export function countdownClock(seconds) {
  const safe = Math.max(0, Math.floor(seconds ?? 0));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

/** How pressing a decision is: critical under a minute, soon under two, otherwise calm. */
export function urgency(seconds) {
  if (seconds === null || seconds === undefined) return "calm";
  if (seconds <= 60) return "critical";
  return seconds <= 120 ? "soon" : "calm";
}

/**
 * Where an accepted order is in its prep time: when it should be ready (acceptance plus the minutes promised), how long is left, and
 * how late it is when that has passed. `percent` is how much of the prep time has gone, from 0 to 100.
 */
export function prepProgress(order, now) {
  const accepted = Date.parse(order?.acceptedAt);
  const minutes = Number(order?.prepMinutes);
  if (Number.isNaN(accepted) || !(minutes > 0)) return null;
  const readyBy = accepted + minutes * 60000;
  const leftMs = readyBy - now;
  return {
    readyBy: new Date(readyBy).toISOString(),
    minutesLeft: Math.max(0, Math.ceil(leftMs / 60000)),
    lateMinutes: leftMs < 0 ? Math.ceil(-leftMs / 60000) : 0,
    overdue: leftMs < 0,
    percent: Math.min(100, Math.max(0, Math.round(((now - accepted) / (minutes * 60000)) * 100))),
  };
}

/** The live board's sections: orders to decide, orders being prepared, and orders waiting for pickup. Anything else is not live. */
export function liveSections(orders) {
  const list = orders ?? [];
  return {
    fresh: list.filter(order => order.state === "PLACED"),
    preparing: list.filter(order => order.state === "ACCEPTED" || order.state === "PREPARING"),
    ready: list.filter(order => order.state === "READY_FOR_PICKUP"),
  };
}

/** Total units on an order. */
export const itemCount = order => (order?.lines ?? []).reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);

/** The ids of orders waiting for a decision that were not waiting before: what the alert sound is for. */
export function newOrderIds(previousIds, orders) {
  const before = new Set(previousIds ?? []);
  return (orders ?? []).filter(order => order.state === "PLACED" && !before.has(order.subOrderId)).map(order => order.subOrderId);
}

const DONE = new Set(["DELIVERED", "PICKED_UP"]);
const NOT_DONE = new Set(["REJECTED", "CANCELLED", "REFUNDED"]);

/** History filters: everything, the orders that went through, or the ones that did not (rejected, cancelled, refunded). */
export function historyFilter(orders, outcome, query) {
  const words = String(query ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (orders ?? []).filter(order => {
    if (outcome === "DONE" && !DONE.has(order.state)) return false;
    if (outcome === "NOT_DONE" && !NOT_DONE.has(order.state)) return false;
    const text = `${orderTag(order.orderId)} ${(order.lines ?? []).map(line => line.name).join(" ")}`.toLowerCase();
    return words.every(word => text.includes(word.replace(/^#/, "")));
  });
}

/** What the history page's orders came to: how many went through, how many did not, and what the items that sold were worth. */
export function historyTotals(orders) {
  let done = 0;
  let notDone = 0;
  let valueMinor = 0;
  for (const order of orders ?? []) {
    if (DONE.has(order.state)) {
      done += 1;
      valueMinor += Number(order.itemsSubtotalMinor) || 0;
    } else if (NOT_DONE.has(order.state)) notDone += 1;
  }
  return { done, notDone, valueMinor };
}

/** The line shown under an order that is not open: its first two items and how many more, "Biryani, Naan +2 more". */
export function itemsSummary(order, shown = 2) {
  const names = (order?.lines ?? []).map(line => line.name);
  const head = names.slice(0, shown).join(", ");
  return names.length > shown ? `${head} +${names.length - shown} more` : head;
}
