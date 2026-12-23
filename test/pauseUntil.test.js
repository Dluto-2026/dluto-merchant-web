import test from "node:test";
import assert from "node:assert/strict";
import { kolkataNowForPicker, pickerToApi } from "../src/workspace/pauseUntil.js";

test("picker value becomes the API's Asia/Kolkata timestamp", () => {
  assert.equal(pickerToApi("2026-11-07T18:30"), "2026-11-07 18:30:00");
});

test("an empty or malformed picker value means no end time", () => {
  assert.equal(pickerToApi(""), null);
  assert.equal(pickerToApi(undefined), null);
  assert.equal(pickerToApi("07/11/2026"), null);
});

test("the picker minimum is India time, whatever the browser time zone", () => {
  assert.equal(kolkataNowForPicker(new Date("2026-12-21T14:00:00Z")), "2026-12-21T19:30");
  assert.equal(kolkataNowForPicker(new Date("2026-12-31T19:00:00Z")), "2027-01-01T00:30");
});
