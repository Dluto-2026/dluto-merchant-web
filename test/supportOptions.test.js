import test from "node:test";
import assert from "node:assert/strict";
import { supportOptions } from "../src/workspace/supportOptions.js";

const order = (id, tag, names, total) => ({ subOrderId: id, orderId: `${tag}-0000-0000-0000-000000000000`, itemsSubtotalMinor: total, lines: names.map(name => ({ name })) });
const fmt = { money: minor => `₹${minor / 100}`, time: value => `at ${value}` };

test("orders are listed by number, items and amount, newest sources first, no duplicates", () => {
  const out = supportOptions("PICKUP", { live: [order("a", "11112222", ["Biryani", "Raita"], 25000)], history: [order("b", "33334444", ["Roll"], 9900), order("a", "11112222", ["Biryani", "Raita"], 25000)] }, "", fmt);
  assert.deepEqual(out.map(option => option.value), ["a", "b"]);
  assert.match(out[0].label, /Biryani, Raita/);
  assert.match(out[0].label, /₹250/);
  assert.match(out[1].label, /Roll/);
});

test("payouts are listed by amount and date", () => {
  const out = supportOptions("PAYOUT", { payouts: [{ payoutId: "p1", amountMinor: 377640, paidAt: "2026-12-20T10:00:00", createdAt: "2026-12-19T10:00:00" }, { payoutId: "p2", amountMinor: 1000, createdAt: "2026-12-18T10:00:00" }] }, "", fmt);
  assert.equal(out[0].value, "p1");
  assert.match(out[0].label, /₹3776.4/);
  assert.match(out[0].label, /Paid at 2026-12-20/);
  assert.match(out[1].label, /Created at 2026-12-18/);
});

test("a reference chosen elsewhere stays selectable even if it is not in the list", () => {
  const out = supportOptions("ORDER_REFUND", { live: [], history: [] }, "zzz", fmt);
  assert.deepEqual(out, [{ value: "zzz", label: "The one you chose" }]);
  assert.deepEqual(supportOptions("ORDER_REFUND", {}, "", fmt), []);
});
