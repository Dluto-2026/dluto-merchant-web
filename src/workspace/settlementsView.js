// Pure helpers for the Settlements page: the periods offered, how a period splits into what the shop keeps and what it pays, how an
// order's money is described, and the order-wise download. Money is integer paise; the page formats it with `money`.

const day = (text) => new Date(`${text}T12:00:00Z`);
const text = (date) => date.toISOString().slice(0, 10);
const shift = (value, days) => text(new Date(day(value).getTime() + days * 86400000));

/** The quick periods: the last 7 days, this month so far, and the whole of last month. Dates are YYYY-MM-DD in India. */
export function periodRange(id, today) {
  if (id === "week") return { from: shift(today, -6), through: today };
  if (id === "month") return { from: `${today.slice(0, 7)}-01`, through: today };
  if (id === "lastMonth") {
    const firstThis = day(`${today.slice(0, 7)}-01`);
    const lastPrev = new Date(firstThis.getTime() - 86400000);
    return { from: `${text(lastPrev).slice(0, 7)}-01`, through: text(lastPrev) };
  }
  return null;
}

/** A commission rate in basis points as a percentage: 1000 becomes "10%", 1250 "12.5%". */
export function percentLabel(bps) {
  const value = Number(bps) / 100;
  return Number.isFinite(value) ? `${Number.isInteger(value) ? value : value.toFixed(2).replace(/0$/, "")}%` : "";
}

/**
 * How the period's sales split: what the shop keeps, the commission and the refunds, each with its share of gross sales for a
 * stacked bar. Shares add to 100 and nothing negative is shown; a period with no sales has no bar.
 */
export function shareBar(summary) {
  const gross = Number(summary?.grossSalesMinor ?? 0);
  if (!(gross > 0)) return [];
  const parts = [
    { key: "net", label: "You keep", minor: Math.max(0, Number(summary.netEarningsMinor)) },
    { key: "commission", label: "Commission", minor: Math.max(0, Number(summary.commissionMinor)) },
    { key: "refunds", label: "Refunds", minor: Math.max(0, Number(summary.refundsMinor)) },
  ];
  const shares = parts.map((part) => Math.round((part.minor / gross) * 100));
  const drift = 100 - shares.reduce((sum, value) => sum + value, 0);
  const biggest = shares.indexOf(Math.max(...shares));
  shares[biggest] += drift;
  return parts.map((part, index) => ({ ...part, percent: shares[index] })).filter((part) => part.minor > 0);
}

/** What an order's money status says: a label and a tone for its chip. */
export function payoutState(state) {
  if (state === "PAID") return { label: "Paid", tone: "green" };
  if (state === "IN_TRANSFER") return { label: "Payout in transfer", tone: "amber" };
  return { label: "Not paid out yet", tone: "neutral" };
}

/** The orders of a filter: all, only those with a refund, or only those not in a payout yet. */
export function filterOrders(orders, filter) {
  if (filter === "REFUND") return orders.filter((order) => order.refundMinor > 0);
  if (filter === "PENDING") return orders.filter((order) => order.payout === "PENDING");
  return orders;
}

/** Average order value in paise; zero when nothing was sold. */
export function averageOrder(summary) {
  return summary?.orders > 0 ? Math.round(summary.grossSalesMinor / summary.orders) : 0;
}

/** The loaded orders as CSV, one row per order, amounts in rupees. */
export function orderEarningsCsv(orders) {
  const cell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const rupees = (paise) => (paise / 100).toFixed(2);
  const rows = [
    ["Order", "Sold at", "Items", "Sales (INR)", "Commission %", "Commission (INR)", "Refund (INR)", "You receive (INR)", "Payout", "Payout batch"],
    ...orders.map((order) => [order.orderTag, order.soldAt, order.itemCount, rupees(order.salesMinor), order.commissionBps / 100,
      rupees(order.commissionMinor), rupees(order.refundMinor), rupees(order.netMinor), order.payout, order.payoutBatch ?? ""]),
  ];
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

const KIND_RANK = { SALE: 0, COMMISSION: 1, REFUND: 2, COMMISSION_REVERSAL: 3 };
export const entryLabel = {
  SALE: "Sale", COMMISSION: "Commission", REFUND: "Refund to customer", COMMISSION_REVERSAL: "Commission returned", PAYOUT: "Payout to your bank",
};

/**
 * The ledger as transactions: every entry of one order (its sale, the commission taken on it, a later refund and the commission given
 * back) is one transaction with the order's name and what it came to; a payout is a transaction of its own. Groups keep the order
 * the entries came in, and inside a group the entries run sale, commission, refund, commission returned.
 */
export function groupTransactions(entries) {
  const groups = [];
  const byOrder = new Map();
  for (const entry of entries ?? []) {
    if (!entry.subOrderId) {
      groups.push({ key: entry.entryId, type: "PAYOUT", orderTag: null, at: entry.createdAt, parts: [entry], netMinor: entry.amountMinor });
      continue;
    }
    let group = byOrder.get(entry.subOrderId);
    if (!group) {
      group = { key: entry.subOrderId, type: "ORDER", orderTag: entry.orderTag ?? null, at: entry.createdAt, parts: [], netMinor: 0 };
      byOrder.set(entry.subOrderId, group);
      groups.push(group);
    }
    group.parts.push(entry);
    group.netMinor += entry.amountMinor;
    if (Date.parse(entry.createdAt) > Date.parse(group.at)) group.at = entry.createdAt;
  }
  for (const group of groups) group.parts.sort((a, b) => (KIND_RANK[a.kind] ?? 9) - (KIND_RANK[b.kind] ?? 9));
  return groups;
}

/** One ordered line as text: "2 × Egg Dum Biryani (Half)"; a name without a size or a quantity still reads fine. */
export function itemLabel(line) {
  const quantity = Number(line?.quantity) > 0 ? `${line.quantity} × ` : "";
  const variant = line?.variantLabel ? ` (${line.variantLabel})` : "";
  return `${quantity}${line?.name ?? "Item"}${variant}`;
}

/** The choices on a line (extras, add-ons) as short text lines: "Extra cheese × 2"; none when it has no choices. */
export function optionLabels(line) {
  const chosen = Array.isArray(line?.selectedOptions) && line.selectedOptions.length > 0
    ? line.selectedOptions.map(option => (option.quantity > 1 ? `${option.name} × ${option.quantity}` : option.name))
    : Array.isArray(line?.options) ? line.options : [];
  return chosen.filter(Boolean);
}
