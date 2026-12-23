// What the shop home screen says, in plain words. Pure functions, no React.
import { DAYS, clockValue, timeLabel } from "./operatingHours.js";
import { rupee } from "./reviewSummary.js";

const parts = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function kolkataClock(now = new Date()) {
  const p = Object.fromEntries(parts.formatToParts(now).map(part => [part.type, part.value]));
  return { day: p.weekday, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export function greeting(now = new Date()) {
  const hour = Math.floor(kolkataClock(now).minutes / 60);
  return hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
}

const minutesOf = time => {
  const [hour, minute] = String(clockValue(time)).split(":").map(Number);
  return hour * 60 + minute;
};
const slotsOn = (hours, day) => (hours?.[day]?.open ? hours[day].slots ?? [] : []);
const endLabel = time => (minutesOf(time) >= 23 * 60 + 59 ? "midnight" : timeLabel(time));

function nextOpening(hours, clock) {
  const later = slotsOn(hours, clock.day).map(slot => slot.startTime).filter(start => minutesOf(start) > clock.minutes)
    .sort((a, b) => minutesOf(a) - minutesOf(b))[0];
  if (later) return `Opens today at ${timeLabel(later)}`;
  const index = DAYS.indexOf(clock.day);
  for (let step = 1; step <= 7; step++) {
    const day = DAYS[(index + step) % 7];
    const first = slotsOn(hours, day).map(slot => slot.startTime).sort((a, b) => minutesOf(a) - minutesOf(b))[0];
    if (first) return `Opens ${step === 1 ? "tomorrow" : day} at ${timeLabel(first)}`;
  }
  return "Opening hours are not set yet";
}

export function statusCard(shop, now = new Date()) {
  if (shop.status === "CLOSE") {
    return { tone: "closed", title: "Shop closed", detail: "Customers can browse the menu but can't place new orders.", reopen: true };
  }
  if (shop.status === "SUSPENDED") {
    return { tone: "closed", title: "Shop suspended", detail: "Contact support to find out why.", reopen: false };
  }
  if (shop.status !== "ACTIVE") {
    return { tone: "closed", title: "Not live yet", detail: "Your shop is waiting to be activated.", reopen: false };
  }
  const clock = kolkataClock(now);
  if (shop.availabilityReason === "OPEN") {
    const slot = slotsOn(shop.operatingHours, clock.day)
      .find(item => minutesOf(item.startTime) <= clock.minutes && clock.minutes <= minutesOf(item.endTime));
    return { tone: "open", title: "Open now", detail: slot ? `Open until ${endLabel(slot.endTime)} today` : "Customers can order from you.", reopen: false };
  }
  return { tone: "later", title: "Closed for now", detail: nextOpening(shop.operatingHours, clock), reopen: false };
}

const plural = (count, one, many) => (count === 1 ? one : many);

export function ordersTile(waiting) {
  const count = Number(waiting) || 0;
  return count > 0
    ? { tone: "attention", value: String(count), label: plural(count, "order waiting", "orders waiting"), action: "Open orders" }
    : { tone: "calm", value: "0", label: "No orders waiting", action: "Open orders" };
}

export function salesTile(summary) {
  const orders = Number(summary?.orders) || 0;
  return {
    tone: "calm", value: rupee(summary?.grossSalesMinor ?? 0), label: "sold today",
    note: orders ? `${orders} ${plural(orders, "order", "orders")}` : "No orders yet", action: "See earnings",
  };
}

export function changesTile(count, canPublish) {
  const waiting = Number(count) || 0;
  if (!waiting) return { tone: "calm", value: "0", label: "No changes waiting", action: "Open items" };
  return {
    tone: "attention", value: String(waiting), action: canPublish ? "Review" : "Open items",
    label: canPublish ? plural(waiting, "change waiting", "changes waiting") : plural(waiting, "change waiting for the Owner", "changes waiting for the Owner"),
  };
}

export function stockTile(low) {
  const count = Number(low) || 0;
  return count > 0
    ? { tone: "attention", value: String(count), label: plural(count, "item low on stock", "items low on stock"), action: "Check stock" }
    : { tone: "calm", value: "✓", label: "Stock looks fine", action: "Check stock" };
}

export function pausedState(capacity, now = new Date()) {
  const ends = Date.parse(capacity?.pausedUntil);
  return Number.isFinite(ends) && ends > now.getTime() ? { until: capacity.pausedUntil, version: capacity.version, canPause: capacity.canPause !== false } : null;
}

const ITEM_TABS = ["catalog", "stock", "drafts", "customer"];
export const openItemsTab = (storage, tab) => storage.setItem("merchant-items-tab", tab);
export function takeItemsTab(storage) {
  const tab = storage.getItem("merchant-items-tab");
  storage.removeItem("merchant-items-tab");
  return ITEM_TABS.includes(tab) ? tab : "catalog";
}
