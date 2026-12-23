import { request, session } from "../api.js";

const storePath = (storeId) => `/api/v1/merchant/stores/${encodeURIComponent(storeId)}`;
const ordersPath = (storeId) => `${storePath(storeId)}/orders`;
const orderPath = (storeId, subOrderId) => `${ordersPath(storeId)}/${encodeURIComponent(subOrderId)}`;

export const rejectReasons = {
  OUT_OF_STOCK: "Out of stock",
  TOO_BUSY: "Too busy",
  CLOSING: "Shop is closing",
  OTHER: "Other",
};

const commandStates = {
  accept: "PLACED",
  reject: "PLACED",
  preparing: "ACCEPTED",
  ready: "PREPARING",
};

export const orderState = (state) => ({
  PLACED: "Awaiting decision",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Ready for pickup",
  PICKED_UP: "Picked up",
  DELIVERED: "Delivered",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
}[state] ?? state);

export function actionsFor(order, now = Date.now()) {
  if (order.state === "PLACED" && order.decisionDeadline && Date.parse(order.decisionDeadline) <= now) {
    return [];
  }
  return Object.keys(commandStates).filter((action) => commandStates[action] === order.state);
}

export function prepTime(input) {
  const value = Number(input);
  return /^\d+$/.test(input) && Number.isInteger(value) && value >= 1 && value <= 240 ? value : null;
}

export function reconciliation(action, state) {
  return state === commandStates[action] ? "unchanged" : "changed";
}

// Share a bounded poll between mounted views of the same signed-in store.
const alertPolls = new Map();
function orderAlerts(storeId, refreshAfterDecision) {
  const key = `${session()?.user?.userId ?? ""}:${storeId}`;
  const now = performance.now();
  for (const [storedKey, poll] of alertPolls) {
    if (poll.expires <= now) alertPolls.delete(storedKey);
  }
  const previous = alertPolls.get(key);
  if (previous && !refreshAfterDecision) return previous.result;
  const result = request(`${ordersPath(storeId)}/alerts`);
  alertPolls.set(key, { result, expires: now + 10_000 });
  return result;
}

export const vendorCommerce = {
  alerts: orderAlerts,
  capacity: (storeId) => request(`${storePath(storeId)}/capacity`),
  updateCapacity: (storeId, body) => request(`${storePath(storeId)}/capacity`, { method: "PUT", body, retry: false }),
  reviews: (storeId, itemId, cursor) => request(`${storePath(storeId)}/items/${encodeURIComponent(itemId)}/reviews?${new URLSearchParams(cursor ? { cursor } : {})}`),
  statement: (storeId, dates) => request(`${storePath(storeId)}/ledger/statement?${new URLSearchParams(dates)}`),
  earningsSummary: (storeId, dates) => request(`${storePath(storeId)}/ledger/summary?${new URLSearchParams(dates)}`),
  orderEarnings: (storeId, dates, page) => request(`${storePath(storeId)}/ledger/orders?${new URLSearchParams({ ...dates, page })}`),
  cases: (storeId, page) => request(`${storePath(storeId)}/support?page=${page}`),
  openCase: (storeId, id, body) => request(`${storePath(storeId)}/support/${encodeURIComponent(id)}`, { method: "PUT", body }),
  adminCases: (page) => request(`/api/v1/admin/commerce/vendor-support?page=${page}`),
  resolveCase: (id, resolution) => request(`/api/v1/admin/commerce/vendor-support/${encodeURIComponent(id)}/resolution`, { method: "PUT", body: { resolution } }),
  inbox: (storeId, filter) => request(`${ordersPath(storeId)}?filter=${encodeURIComponent(filter)}`),
  history: (storeId, page) => request(`${ordersPath(storeId)}/history?page=${page}`),
  detail: (storeId, id) => request(orderPath(storeId, id)),
  command: (storeId, id, action, body) =>
    request(`${orderPath(storeId, id)}/${action}`, { method: "POST", body, retry: false }),
  ledger: (storeId) => request(`${storePath(storeId)}/ledger`),
};

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const indiaTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});

export const money = (paise) => inr.format(paise / 100);
export const orderTime = (value) => value && Number.isFinite(Date.parse(value))
  ? `${indiaTime.format(new Date(value))} IST` : undefined;

export function statementCsv(statement) {
  const cell = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rows = [
    ["From", "Through", "Opening balance (paise)", "Closing balance (paise)"],
    [statement.from, statement.through, statement.openingBalanceMinor, statement.closingBalanceMinor],
    [],
    ["Entry", "Posted at", "Kind", "Amount (paise)", "Shop order", "Refund", "Payout", "Order"],
    ...statement.entries.map(row => [row.entryId, row.createdAt, row.kind, row.amountMinor,
      row.subOrderId, row.refundId, row.payoutId, row.orderTag]),
  ];
  return rows.map(row => row.map(cell).join(",")).join("\r\n");
}

export function statementRangeError(from, through, today) {
  if (!from || !through) return "Choose both statement dates.";
  if (from > through) return "The end date must be on or after the start date.";
  if (through > today) return "Choose an end date no later than today.";
  const dayMs = 24 * 60 * 60 * 1000;
  if (Date.parse(through) - Date.parse(from) >= 93 * dayMs) return "Choose a range of 93 calendar days or fewer.";
  return "";
}
