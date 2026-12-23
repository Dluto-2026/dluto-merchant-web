import test from "node:test";
import assert from "node:assert/strict";
import { shopAccessLost } from "../src/workspace/accessRules.js";

const shop = "/shops/9a48aad8-9870-4f85-85c1-4aa3be843c8f";

test("losing a shop is a failed read of the shop itself, not a refused action", () => {
  assert.equal(shopAccessLost(403, "GET", shop), true);
  assert.equal(shopAccessLost(404, "GET", shop), true);
  assert.equal(shopAccessLost(404, undefined, shop), true);
  assert.equal(shopAccessLost(403, undefined, shop + "/"), true);
});

test("a refused sub-page (bank, team) does not throw the person out of the shop", () => {
  assert.equal(shopAccessLost(403, "GET", shop + "/financial-profile"), false);
  assert.equal(shopAccessLost(403, "GET", shop + "/members?page=0"), false);
});

test("a refused action stays on the page so its message can be shown", () => {
  assert.equal(shopAccessLost(403, "POST", shop), false);
  assert.equal(shopAccessLost(403, "PUT", shop), false);
  assert.equal(shopAccessLost(403, "patch", shop), false);
  assert.equal(shopAccessLost(403, "DELETE", shop), false);
  assert.equal(shopAccessLost(409, "GET", shop), false);
  assert.equal(shopAccessLost(500, "GET", shop), false);
});
