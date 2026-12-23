import { test } from "node:test";
import assert from "node:assert/strict";
const values = new Map();
globalThis.localStorage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
const { actionsFor, prepTime, reconciliation, statementCsv, statementRangeError, vendorCommerce } = await import("../src/workspace/vendorCommerce.js");

test("actions follow the paid order state and stop at the decision deadline", () => {
  const deadline = "2026-11-27T19:30:00+05:30";
  const time = Date.parse(deadline);
  assert.deepEqual(actionsFor({ state: "PLACED", decisionDeadline: deadline }, time - 1), ["accept", "reject"]);
  assert.deepEqual(actionsFor({ state: "PLACED", decisionDeadline: deadline }, time), []);
  assert.deepEqual(actionsFor({ state: "ACCEPTED" }), ["preparing"]);
  assert.deepEqual(actionsFor({ state: "PREPARING" }), ["ready"]);
  assert.deepEqual(actionsFor({ state: "READY_FOR_PICKUP" }), []);
  assert.deepEqual(actionsFor({ state: "REFUNDED" }), []);
});

test("prep accepts only whole minutes in the server's supported range", () => {
  assert.equal(prepTime("1"), 1);
  assert.equal(prepTime("240"), 240);
  for (const value of ["", "0", "1.5", "1e2", "241", "-1"]) assert.equal(prepTime(value), null);
});

test("an uncertain write is reconciled against the current server state", () => {
  assert.equal(reconciliation("reject", "REFUNDED"), "changed");
  assert.equal(reconciliation("accept", "PLACED"), "unchanged");
  assert.equal(reconciliation("accept", "REFUNDED"), "changed");
  assert.equal(reconciliation("ready", "DELIVERED"), "changed");
});

test("the merchant adapter uses the Vite API proxy paths and sends a prep decision once", async () => {
  globalThis.window = new EventTarget();
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, init) => {
    calls.push([path, init.method, init.body]);
    return Response.json({});
  };
  try {
    await vendorCommerce.inbox("shop-id", "OPEN");
    await vendorCommerce.history("shop-id", 2);
    await vendorCommerce.detail("shop-id", "order-id");
    await vendorCommerce.command("shop-id", "order-id", "accept", { prepMinutes: 17 });
    await vendorCommerce.ledger("shop-id");
    assert.deepEqual(calls, [
      ["/api/v1/merchant/stores/shop-id/orders?filter=OPEN", "GET", undefined],
      ["/api/v1/merchant/stores/shop-id/orders/history?page=2", "GET", undefined],
      ["/api/v1/merchant/stores/shop-id/orders/order-id", "GET", undefined],
      ["/api/v1/merchant/stores/shop-id/orders/order-id/accept", "POST", '{"prepMinutes":17}'],
      ["/api/v1/merchant/stores/shop-id/ledger", "GET", undefined],
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("statement export retains integer paise and includes the accounting interval", () => {
  const csv = statementCsv({ from: "2026-11-01", through: "2026-11-28", openingBalanceMinor: 12000,
    closingBalanceMinor: 11650, entries: [{ entryId: "entry-id", createdAt: "2026-11-28T09:12:00+05:30",
      kind: "COMMISSION", amountMinor: -350, subOrderId: "shop-order" }] });
  assert.match(csv, /"2026-11-01","2026-11-28","12000","11650"/);
  assert.match(csv, /"COMMISSION","-350","shop-order","",""/);
});

test("statement dates count both endpoints and use the current India date limit", () => {
  assert.equal(statementRangeError("2026-08-29", "2026-11-29", "2026-11-29"), "");
  assert.match(statementRangeError("2026-08-28", "2026-11-29", "2026-11-29"), /93 calendar days/);
  assert.match(statementRangeError("2026-11-27", "2026-11-30", "2026-11-29"), /no later than today/);
  assert.match(statementRangeError("2026-11-28", "2026-11-27", "2026-11-29"), /on or after/);
});
