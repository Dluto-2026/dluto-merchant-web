import { itemsSummary, orderTag } from "./ordersView.js";

// The things a support case can be about, as readable choices instead of an ID to type.
export function supportOptions(kind, { live = [], history = [], payouts = [] }, selected, { money, time }) {
  const options = [];
  if (kind === "PAYOUT") {
    for (const payout of payouts) {
      const when = payout.paidAt ? `Paid ${time(payout.paidAt)}` : `Created ${time(payout.createdAt)}`;
      options.push({ value: payout.payoutId, label: `${money(payout.amountMinor)} · ${when}` });
    }
  } else {
    const seen = new Set();
    for (const order of [...live, ...history]) {
      if (seen.has(order.subOrderId)) continue;
      seen.add(order.subOrderId);
      options.push({ value: order.subOrderId, label: `Order #${orderTag(order.orderId)} · ${itemsSummary(order)} · ${money(order.itemsSubtotalMinor)}` });
    }
  }
  if (selected && !options.some(option => option.value === selected)) options.push({ value: selected, label: "The one you chose" });
  return options;
}
