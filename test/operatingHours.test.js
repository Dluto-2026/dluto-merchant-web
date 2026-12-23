import { test } from "node:test";
import assert from "node:assert/strict";
import { clockValue, hoursErrors, normalizeWeek, timeLabel, weekdayAt } from "../src/workspace/operatingHours.js";

test("renders saved times as local clock times and finds today in the shop's timezone", () => {
  assert.match(timeLabel("21:15"), /9:15\s*pm/i);
  assert.equal(timeLabel(""), "—");
  assert.equal(weekdayAt("Asia/Kolkata", new Date("2026-11-28T20:00:00Z")), "Sunday");
  assert.equal(weekdayAt("invalid"), null);
});

test("requires one open day and ordered same-day intervals, allowing adjacent slots", () => {
  const first = { startTime: "09:00", endTime: "12:00" };
  const week = second => ({ Monday: { open: true, slots: [first, second] } });
  assert.match(hoursErrors({}).week, /at least one open day/);
  assert.deepEqual(hoursErrors(week({ startTime: "12:00", endTime: "21:00" })), {});
  assert.match(hoursErrors(week({ startTime: "11:00", endTime: "18:00" })).Monday, /overlapping/);
  assert.match(hoursErrors(week({ startTime: "18:00", endTime: "02:00" })).Monday, /same day/);
  assert.match(hoursErrors(week({ startTime: "", endTime: "21:00" })).Monday, /both/);
});

test("a time with seconds is read as hours and minutes", () => {
  assert.equal(clockValue("23:59:59"), "23:59");
  assert.equal(clockValue("00:00:00"), "00:00");
  assert.equal(clockValue("09:30"), "09:30");
  assert.equal(clockValue("09:30:15.250"), "09:30");
  assert.equal(clockValue(""), "");
  assert.equal(clockValue("25:00:00"), "25:00:00");
  assert.equal(clockValue(undefined), undefined);
});

test("an all-day shop shows its closing time and can be saved or edited", () => {
  assert.match(timeLabel("23:59:59"), /11:59\s*pm/i);
  assert.match(timeLabel("00:00:00"), /12:00\s*am/i);
  const allDay = { Monday: { open: true, slots: [{ startTime: "00:00:00", endTime: "23:59:59" }] } };
  assert.deepEqual(hoursErrors(allDay), {});
  const edited = { Monday: { open: true, slots: [{ startTime: "00:00:00", endTime: "22:30" }] } };
  assert.deepEqual(hoursErrors(edited), {});
});

test("normalizing a week keeps days and open flags and drops only the seconds", () => {
  const week = { Monday: { open: true, slots: [{ startTime: "00:00:00", endTime: "23:59:59" }] }, Tuesday: { open: false, slots: [] } };
  assert.deepEqual(normalizeWeek(week), { Monday: { open: true, slots: [{ startTime: "00:00", endTime: "23:59" }] }, Tuesday: { open: false, slots: [] } });
  assert.deepEqual(normalizeWeek(undefined), {});
});

test("a closing time that is still before the opening time is rejected after normalizing", () => {
  const week = { Monday: { open: true, slots: [{ startTime: "10:00:00", endTime: "09:59:59" }] } };
  assert.match(hoursErrors(week).Monday, /same day/);
});
