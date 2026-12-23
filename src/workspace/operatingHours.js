export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const MAX_INTERVALS = 3;
const timePattern = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
const clock = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });

const withSeconds = /^([01][0-9]|2[0-3]):([0-5][0-9]):[0-5][0-9](?:\.\d+)?$/;

/**
 * A time as the editor handles it: hours and minutes. The server sends the times it stores, and a shop opened "all day" is
 * stored as 00:00:00 to 23:59:59, with seconds. A time input that is given seconds keeps them, and the check below accepts
 * only hours and minutes, so a closing time like that could neither be shown nor changed. Seconds are dropped here instead;
 * anything that is not a time is returned as it is, so the check still rejects it.
 */
export function clockValue(value) {
  const text = typeof value === "string" ? value.trim() : value;
  const match = typeof text === "string" ? withSeconds.exec(text) : null;
  return match ? `${match[1]}:${match[2]}` : text;
}

/** The whole week with every slot's times in hours and minutes. Days and open flags are left as they are. */
export function normalizeWeek(week) {
  const result = {};
  for (const [day, hours] of Object.entries(week ?? {})) {
    result[day] = hours?.slots
      ? { ...hours, slots: hours.slots.map(slot => ({ ...slot, startTime: clockValue(slot.startTime), endTime: clockValue(slot.endTime) })) }
      : hours;
  }
  return result;
}

export function timeLabel(value) {
  const time = clockValue(value);
  return timePattern.test(time) ? clock.format(new Date(`2000-01-01T${time}:00Z`)) : "—";
}

export function weekdayAt(timeZone, now = new Date()) {
  if (!timeZone) return null;
  try {
    return new Intl.DateTimeFormat("en-IN", { weekday: "long", timeZone }).format(now);
  } catch {
    return null;
  }
}

export function hoursErrors(input) {
  const week = normalizeWeek(input);
  const errors = {};
  if (!DAYS.some(day => week[day]?.open)) errors.week = "Choose at least one open day.";

  for (const day of DAYS) {
    if (!week[day]?.open) continue;
    const slots = week[day].slots ?? [];
    if (!slots.length || slots.length > MAX_INTERVALS) {
      errors[day] = "Add one to three time slots.";
    } else if (slots.some(({ startTime, endTime }) => !timePattern.test(startTime) || !timePattern.test(endTime))) {
      errors[day] = "Enter both opening and closing times for every slot.";
    } else if (slots.some(({ startTime, endTime }) => startTime >= endTime)) {
      errors[day] = "Each closing time must be later than its opening time on the same day.";
    } else if (slots.some(({ startTime }, index) => index > 0 && startTime < slots[index - 1].endTime)) {
      errors[day] = "List time slots in order and keep them from overlapping.";
    }
  }
  return errors;
}
