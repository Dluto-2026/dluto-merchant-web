import test from "node:test";
import assert from "node:assert/strict";
import { cardState, changeKind, kindTitle, splitDrafts, stepProgress } from "../src/workspace/pendingChanges.js";

const done = { stepStatuses: { details: "COMPLETE", photos: "COMPLETE", selling: "COMPLETE", review: "INCOMPLETE" } };
const partial = { stepStatuses: { details: "COMPLETE", photos: "INCOMPLETE", selling: "COMPLETE" } };

test("progress counts the three working steps and ignores review", () => {
  assert.deepEqual(stepProgress(done), { done: 3, total: 3, complete: true });
  assert.deepEqual(stepProgress(partial), { done: 2, total: 3, complete: false });
});

test("a draft with missing or odd step data shows zero steps, never crashes", () => {
  assert.deepEqual(stepProgress({}), { done: 0, total: 3, complete: false });
  assert.deepEqual(stepProgress({ stepStatuses: { PHOTOS: "DONE" } }), { done: 0, total: 3, complete: false });
  assert.deepEqual(stepProgress(null), { done: 0, total: 3, complete: false });
});

test("kind: new dish, price change, photo change, otherwise edit", () => {
  assert.equal(changeKind("NEW", null), "new");
  assert.equal(changeKind(undefined, null), "new");
  assert.equal(changeKind("AMEND", ["Half price: ₹119 → ₹129", "Full price: ₹150 → ₹160"]), "price");
  assert.equal(changeKind("AMEND", ["Photos: 1 before, 2 now"]), "photo");
  assert.equal(changeKind("AMEND", ["Half price: ₹119 → ₹129", "Description changed"]), "edit");
  assert.equal(changeKind("AMEND", []), "edit");
  assert.equal(changeKind("AMEND", null), "edit");
});

test("titles read in plain words and survive a blank name", () => {
  assert.equal(kindTitle("price", "Egg Dum Biryani"), "Price change · Egg Dum Biryani");
  assert.equal(kindTitle("new", "Egg Roll"), "New dish · Egg Roll");
  assert.equal(kindTitle("photo", "Sweet Lassi"), "Photo change · Sweet Lassi");
  assert.equal(kindTitle("edit", "Boondi Raita"), "Edit · Boondi Raita");
  assert.equal(kindTitle("price", "  "), "Price change · Untitled item");
});

test("the card says the right thing for an Owner and for a Manager", () => {
  assert.deepEqual(cardState(done, { canPublish: true }), { label: "Ready to publish", action: "publish", actionLabel: "Review and publish" });
  assert.deepEqual(cardState(partial, { canPublish: true }), { label: "Still being prepared", action: "open", actionLabel: "Open draft" });
  assert.deepEqual(cardState(done, { canPublish: false }), { label: "Waiting for the Owner to publish", action: "view", actionLabel: "View" });
  assert.deepEqual(cardState(partial, { canPublish: false }), { label: "Not finished yet", action: "open", actionLabel: "Continue editing" });
});

test("drafts split into pending and past, newest first, other states dropped", () => {
  const items = [
    { id: 1, status: "DRAFT", updatedAt: "2026-12-21 10:00:00" },
    { id: 2, status: "FINALIZED", updatedAt: "2026-11-30 09:00:00" },
    { id: 3, status: "DRAFT", updatedAt: "2026-12-21 22:00:00" },
    { id: 4, status: "FINALIZED", updatedAt: "2026-11-30 15:00:00" },
    { id: 5, status: "ABANDONED", updatedAt: "2026-12-01 00:00:00" },
  ];
  const { pending, past } = splitDrafts(items);
  assert.deepEqual(pending.map(i => i.id), [3, 1]);
  assert.deepEqual(past.map(i => i.id), [4, 2]);
});

import { pickStep } from "../src/workspace/pendingChanges.js";

test("the editor opens on the requested step when it is available, otherwise on details", () => {
  const available = ["details", "photos", "selling", "catalog", "review"];
  assert.equal(pickStep("selling", available), "selling");
  assert.equal(pickStep("review", available), "review");
  assert.equal(pickStep("review", ["details", "photos"]), "details");
  assert.equal(pickStep("nonsense", available), "details");
  assert.equal(pickStep(null, available), "details");
  assert.equal(pickStep("photos", undefined), "details");
});

import { pickOpenEdit } from "../src/workspace/pendingChanges.js";

test("an open edit for the same dish is reused, the newest one if there are several", () => {
  const drafts = [
    { id: 11, purpose: "AMEND", targetItemId: "egg", updatedAt: "2026-12-21 10:00:00" },
    { id: 12, purpose: "AMEND", targetItemId: "egg", updatedAt: "2026-12-21 22:00:00" },
    { id: 13, purpose: "AMEND", targetItemId: "lassi", updatedAt: "2026-12-21 23:00:00" },
    { id: 14, purpose: "NEW", targetItemId: null, updatedAt: "2026-12-21 23:30:00" },
  ];
  assert.equal(pickOpenEdit(drafts, "egg"), 12);
  assert.equal(pickOpenEdit(drafts, "lassi"), 13);
  assert.equal(pickOpenEdit(drafts, "roll"), null);
  assert.equal(pickOpenEdit([], "egg"), null);
  assert.equal(pickOpenEdit(null, "egg"), null);
});

test("product content counts as a fourth step once it is known", () => {
  assert.deepEqual(stepProgress(done, true), { done: 4, total: 4, complete: true });
  assert.deepEqual(stepProgress(done, false), { done: 3, total: 4, complete: false });
  assert.deepEqual(stepProgress(partial, true), { done: 3, total: 4, complete: false });
  assert.deepEqual(stepProgress(done, undefined), { done: 3, total: 3, complete: true });
});

test("a card is not ready to publish while product content is missing", () => {
  assert.deepEqual(cardState(done, { canPublish: true, catalogDone: false }), { label: "Still being prepared", action: "open", actionLabel: "Open draft" });
  assert.deepEqual(cardState(done, { canPublish: true, catalogDone: true }), { label: "Ready to publish", action: "publish", actionLabel: "Review and publish" });
  assert.equal(cardState(done, { canPublish: false, catalogDone: false }).label, "Not finished yet");
  assert.equal(cardState(done, { canPublish: false }).label, "Waiting for the Owner to publish");
});

import { draftHeading } from "../src/workspace/pendingChanges.js";

test("the draft page names the dish and says what is going on", () => {
  assert.deepEqual(draftHeading({ status: "DRAFT", purpose: "AMEND", details: { name: " Egg Roll " } }),
    { title: "Egg Roll", kind: "Editing a published item", note: "Customers still see the old version until it is published." });
  assert.deepEqual(draftHeading({ status: "DRAFT", purpose: "NEW", details: { name: "Sweet Lassi" } }),
    { title: "Sweet Lassi", kind: "New item", note: "Customers can't see it until it is published." });
  assert.equal(draftHeading({ status: "DRAFT", details: {} }).title, "Untitled item");
  assert.equal(draftHeading(null).title, "Untitled item");
  assert.equal(draftHeading({ status: "FINALIZED", purpose: "NEW", details: { name: "Raita" } }).note, "This item has been published.");
});
