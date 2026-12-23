import test from "node:test";
import assert from "node:assert/strict";
import { errorText } from "../src/errorText.js";

test("each kind of failure says what it means and what to do", () => {
  assert.deepEqual(errorText({ status: 404, message: "Application not found." }), { title: "We couldn’t find that", detail: "It may have been removed. Go back and try again." });
  assert.deepEqual(errorText({ status: 403, message: "Shop owner access is required." }), { title: "You can’t do this", detail: "Shop owner access is required." });
  assert.equal(errorText({ status: 403 }).detail, "Ask the shop Owner to do this.");
  assert.deepEqual(errorText({ status: 401 }), { title: "Please sign in again", detail: "Your sign-in has ended." });
  assert.equal(errorText({ status: 409, message: "Draft changed. Reload before publication." }).title, "This changed while you were working");
  assert.equal(errorText({ status: 409, message: "Draft changed." }).detail, "Draft changed.");
  assert.deepEqual(errorText({ status: 429 }), { title: "Too many tries", detail: "Wait a minute and try again." });
});

test("validation messages from the server are shown as they are", () => {
  assert.deepEqual(errorText({ status: 400, message: "Provide ingredients before publication." }), { title: "Please check this", detail: "Provide ingredients before publication." });
  assert.equal(errorText({ status: 422, message: "Enter a valid price." }).title, "Please check this");
});

test("server and network failures are not blamed on the person", () => {
  assert.deepEqual(errorText({ status: 500, message: "boom" }), { title: "Something went wrong", detail: "Please try again in a moment. If it keeps happening, use Help." });
  assert.equal(errorText(new Error("Failed to fetch")).title, "Something went wrong");
  assert.deepEqual(errorText("plain text"), { title: "We couldn’t complete that action", detail: "plain text" });
  assert.equal(errorText({ status: 418, message: "x" }).title, "We couldn’t complete that action");
});
