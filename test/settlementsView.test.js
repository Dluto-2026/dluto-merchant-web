import { test } from "node:test";
import assert from "node:assert/strict";
import { averageOrder, filterOrders, orderEarningsCsv, payoutState, percentLabel, periodRange, shareBar } from "../src/workspace/settlementsView.js";

test("the quick periods end today and last month is the whole month", () => {
  assert.deepEqual(periodRange("week", "2026-12-02"), { from: "2026-11-26", through: "2026-12-02" });
  assert.deepEqual(periodRange("month", "2026-12-02"), { from: "2026-12-01", through: "2026-12-02" });
  assert.deepEqual(periodRange("lastMonth", "2026-12-02"), { from: "2026-11-01", through: "2026-11-30" });
  assert.deepEqual(periodRange("lastMonth", "2026-03-15"), { from: "2026-02-01", through: "2026-02-28" });
  assert.deepEqual(periodRange("lastMonth", "2027-01-05"), { from: "2026-12-01", through: "2026-12-31" });
  assert.equal(periodRange("custom", "2026-12-02"), null);
});

test("a commission rate reads as a percentage", () => {
  assert.equal(percentLabel(1000), "10%");
  assert.equal(percentLabel(1250), "12.5%");
  assert.equal(percentLabel(0), "0%");
  assert.equal(percentLabel(undefined), "");
});

test("the split of sales adds to one hundred and hides empty parts", () => {
  const bar = shareBar({ grossSalesMinor: 150000, netEarningsMinor: 117000, commissionMinor: 13000, refundsMinor: 20000 });
  assert.deepEqual(bar.map((part) => part.key), ["net", "commission", "refunds"]);
  assert.equal(bar.reduce((sum, part) => sum + part.percent, 0), 100);
  const noRefunds = shareBar({ grossSalesMinor: 255500, netEarningsMinor: 229950, commissionMinor: 25550, refundsMinor: 0 });
  assert.deepEqual(noRefunds.map((part) => part.key), ["net", "commission"]);
  assert.equal(noRefunds[0].percent, 90);
  assert.deepEqual(shareBar({ grossSalesMinor: 0 }), []);
  assert.deepEqual(shareBar(undefined), []);
});

test("an order's money status has a label and a tone", () => {
  assert.deepEqual(payoutState("PAID"), { label: "Paid", tone: "green" });
  assert.equal(payoutState("IN_TRANSFER").tone, "amber");
  assert.equal(payoutState("PENDING").label, "Not paid out yet");
  assert.equal(payoutState(undefined).tone, "neutral");
});

test("orders can be filtered to refunds or to those awaiting payout", () => {
  const orders = [{ id: 1, refundMinor: 0, payout: "PAID" }, { id: 2, refundMinor: 500, payout: "PENDING" }, { id: 3, refundMinor: 0, payout: "PENDING" }];
  assert.deepEqual(filterOrders(orders, "ALL").map((order) => order.id), [1, 2, 3]);
  assert.deepEqual(filterOrders(orders, "REFUND").map((order) => order.id), [2]);
  assert.deepEqual(filterOrders(orders, "PENDING").map((order) => order.id), [2, 3]);
});

test("the average order is per order and zero without any", () => {
  assert.equal(averageOrder({ orders: 5, grossSalesMinor: 255500 }), 51100);
  assert.equal(averageOrder({ orders: 0, grossSalesMinor: 0 }), 0);
  assert.equal(averageOrder(undefined), 0);
});

test("the download has a row per order with rupees and a quoted header", () => {
  const csv = orderEarningsCsv([{ orderTag: "71F3", soldAt: "2026-11-30T23:01:22+05:30", itemCount: 3, salesMinor: 78700, commissionBps: 1000, commissionMinor: 7870, refundMinor: 0, netMinor: 70830, payout: "PENDING", payoutBatch: null }]);
  const [header, row] = csv.split("\r\n");
  assert.match(header, /^"Order","Sold at"/);
  assert.equal(row, '"71F3","2026-11-30T23:01:22+05:30","3","787.00","10","78.70","0.00","708.30","PENDING",""');
});

import { groupTransactions } from "../src/workspace/settlementsView.js";

const entry = (id, kind, amountMinor, subOrderId, createdAt, orderTag = "C29F") => ({ entryId: id, kind, amountMinor, subOrderId, createdAt, orderTag: subOrderId ? orderTag : undefined });

test("the sale and commission of one order are one transaction with what it came to", () => {
  const groups = groupTransactions([
    entry("e2", "COMMISSION", -7870, "o1", "2026-12-02T09:45:00+05:30"),
    entry("e1", "SALE", 78700, "o1", "2026-12-02T09:45:00+05:30"),
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].type, "ORDER");
  assert.equal(groups[0].orderTag, "C29F");
  assert.deepEqual(groups[0].parts.map(part => part.kind), ["SALE", "COMMISSION"]);
  assert.equal(groups[0].netMinor, 70830);
});

test("a later refund and the commission returned join the same transaction", () => {
  const groups = groupTransactions([
    entry("r2", "COMMISSION_REVERSAL", 1000, "o1", "2026-12-03T10:00:00+05:30"),
    entry("r1", "REFUND", -10000, "o1", "2026-12-03T10:00:00+05:30"),
    entry("e2", "COMMISSION", -7870, "o1", "2026-12-02T09:45:00+05:30"),
    entry("e1", "SALE", 78700, "o1", "2026-12-02T09:45:00+05:30"),
  ]);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].parts.map(part => part.kind), ["SALE", "COMMISSION", "REFUND", "COMMISSION_REVERSAL"]);
  assert.equal(groups[0].netMinor, 78700 - 7870 - 10000 + 1000);
  assert.equal(groups[0].at, "2026-12-03T10:00:00+05:30");
});

test("different orders stay apart, in the order the entries came, and a payout stands alone", () => {
  const groups = groupTransactions([
    entry("p1", "PAYOUT", -900000, null, "2026-12-03T12:00:00+05:30"),
    entry("a2", "COMMISSION", -4870, "oA", "2026-12-02T20:00:00+05:30", "F810"),
    entry("a1", "SALE", 48700, "oA", "2026-12-02T20:00:00+05:30", "F810"),
    entry("b1", "SALE", 47700, "oB", "2026-12-01T19:00:00+05:30", "AE61"),
  ]);
  assert.deepEqual(groups.map(group => [group.type, group.orderTag]), [["PAYOUT", null], ["ORDER", "F810"], ["ORDER", "AE61"]]);
  assert.equal(groups[0].netMinor, -900000);
});

test("no entries give no transactions", () => {
  assert.deepEqual(groupTransactions([]), []);
  assert.deepEqual(groupTransactions(undefined), []);
});

import { itemLabel, optionLabels } from "../src/workspace/settlementsView.js";

test("an ordered line reads with its quantity and size", () => {
  assert.equal(itemLabel({ name: "Egg Dum Biryani", variantLabel: "Half", quantity: 2 }), "2 × Egg Dum Biryani (Half)");
  assert.equal(itemLabel({ name: "Butter Naan", variantLabel: null, quantity: 4 }), "4 × Butter Naan");
  assert.equal(itemLabel({ name: "Raita" }), "Raita");
  assert.equal(itemLabel(undefined), "Item");
});

test("the choices on a line are listed with their counts", () => {
  assert.deepEqual(optionLabels({ selectedOptions: [{ name: "Extra cheese", quantity: 2 }, { name: "No onion", quantity: 1 }] }), ["Extra cheese × 2", "No onion"]);
  assert.deepEqual(optionLabels({ options: ["Spicy"] }), ["Spicy"]);
  assert.deepEqual(optionLabels({ selectedOptions: [], options: [] }), []);
  assert.deepEqual(optionLabels(undefined), []);
});
