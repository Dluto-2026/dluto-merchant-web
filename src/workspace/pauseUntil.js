// The catalog API takes pause end times as "yyyy-MM-dd HH:mm:ss" in Asia/Kolkata. The browser's date-time picker works in
// "yyyy-MM-ddTHH:mm", so these helpers convert between the two and give the picker an India-time minimum.
const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function kolkataNowForPicker(now = new Date()) {
  const p = Object.fromEntries(parts.formatToParts(now).map(part => [part.type, part.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function pickerToApi(value) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value ?? "") ? `${value.replace("T", " ")}:00` : null;
}
