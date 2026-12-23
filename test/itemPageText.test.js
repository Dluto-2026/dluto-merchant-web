import test from "node:test";
import assert from "node:assert/strict";
import { archiveWarning, itemStateLabel, itemToggle, readinessText, selectionRule } from "../src/workspace/itemPageText.js";

test("why an item cannot be turned on, in plain words", () => {
  assert.equal(readinessText("APPROVED_GALLERY_REQUIRED"), "Add at least one photo and choose a cover photo.");
  assert.equal(readinessText("NO_ACTIVE_VARIANT"), "Add at least one selling option.");
  assert.equal(readinessText("PRIMARY_CATEGORY_REQUIRED"), "Choose a category for this item.");
  assert.equal(readinessText("CATEGORY_PATH_INACTIVE"), "The chosen category is not available right now. Choose another one.");
  assert.equal(readinessText("ITEM_ARCHIVED"), "This item was removed.");
  assert.equal(readinessText("SOMETHING_NEW"), "Something new");
});

test("item states and the single on/off button", () => {
  assert.equal(itemStateLabel("ENABLED"), "On sale");
  assert.equal(itemStateLabel("DISABLED"), "Turned off");
  assert.equal(itemStateLabel("ARCHIVED"), "Removed");
  assert.equal(itemStateLabel("WEIRD"), "Weird");
  assert.deepEqual(itemToggle("ENABLED", []), { action: "disable", label: "Turn off", note: "Customers will not see it until you turn it on again." });
  assert.deepEqual(itemToggle("DISABLED", []), { action: "enable", label: "Turn on", note: "Customers will be able to see and order it." });
  assert.equal(itemToggle("DISABLED", ["APPROVED_GALLERY_REQUIRED"]).action, null);
  assert.equal(itemToggle("ARCHIVED", []).action, null);
});

test("add-on choice rules read as sentences", () => {
  assert.equal(selectionRule(0, 1), "Optional, up to 1");
  assert.equal(selectionRule(1, 1), "Customer must choose 1");
  assert.equal(selectionRule(0, 3), "Optional, up to 3");
  assert.equal(selectionRule(1, 3), "Customer must choose 1 to 3");
  assert.equal(selectionRule(2, 2), "Customer must choose 2");
  assert.equal(selectionRule(undefined, undefined), "");
});

test("removing an item warns that it cannot be undone", () => {
  assert.match(archiveWarning("Egg Roll"), /Egg Roll/);
  assert.match(archiveWarning("Egg Roll"), /cannot be undone/);
});
