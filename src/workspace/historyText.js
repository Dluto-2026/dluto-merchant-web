// Plain-language descriptions of item events and stock movements, for shopkeepers rather than engineers.
const sentence = code => {
  const text = String(code ?? "").toLowerCase().replaceAll("_", " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "Change";
};

export function describeEvent(event, names = {}, formatTime = value => String(value)) {
  const changes = event.changes ?? {};
  const name = names[changes.childId];
  const until = changes.unavailableUntil ? ` until ${formatTime(changes.unavailableUntil)}` : "";
  const notes = [];
  if (changes.reason) notes.push(String(changes.reason));
  switch (event.action) {
    case "CREATE":
      return { tone: "good", title: "Item added to your catalog", notes };
    case "APPLY_AMENDMENT": {
      if (Number.isFinite(changes.beforePhotos) && Number.isFinite(changes.afterPhotos)) {
        notes.unshift(`Photos: ${changes.beforePhotos} before, ${changes.afterPhotos} now`);
      } else if (changes.photoCredit) notes.unshift("Photo changed");
      return { tone: "info", title: "Changes published", notes };
    }
    case "ENABLE":
      return { tone: "good", title: "Item turned on", notes: ["Customers can see and order it.", ...notes] };
    case "DISABLE":
      return { tone: "warn", title: "Item turned off", notes: ["Customers can't see or order it.", ...notes] };
    case "ARCHIVE":
      return { tone: "bad", title: "Item removed from your catalog", notes };
    case "VARIANT_AVAILABILITY":
    case "MODIFIER_AVAILABILITY": {
      const subject = name ?? (event.action === "VARIANT_AVAILABILITY" ? "A selling option" : "An add-on");
      return changes.available === false
        ? { tone: "warn", title: `${subject} paused${until}`, notes }
        : { tone: "good", title: `${subject} available again`, notes };
    }
    default:
      return { tone: "neutral", title: sentence(event.action), notes };
  }
}

export function formatQuantity(amount, unit) {
  const value = Math.abs(Number(amount) || 0);
  if (unit === "GRAM") return value >= 1000 ? `${Number((value / 1000).toFixed(2))} kg` : `${value} g`;
  return `${value} ${value === 1 ? "unit" : "units"}`;
}

const reasonText = {
  DELIVERY: "Delivery received", PHYSICAL_COUNT: "Counted by you", DAMAGE: "Damaged", SPOILAGE: "Spoiled",
  CORRECTION: "Correction", POLICY_CHANGE: "Stock settings changed", OTHER: "Other reason",
  SUB_ORDER_RESERVED: "Kept aside for a customer order", HOLD_EXPIRED: "Customer didn't pay in time",
  ORDER_REJECTED: "Order was rejected", ORDER_CANCELLED: "Order was cancelled",
};

const portalNotes = new Set(["Stock received", "Stock counted", "Stock alert settings changed", "Stock damaged", "Stock spoiled", "Stock removed", "Stock hold released."]);

export function describeMovement(move, unit) {
  const why = reasonText[move.reasonCode];
  const typed = (move.reason ?? "").trim();
  const notes = typed && !portalNotes.has(typed.replace(/\.$/, "") ) && !portalNotes.has(typed) && typed !== why ? [typed] : [];
  const left = `Now ${formatQuantity(move.onHandAfter, unit)}`;
  switch (move.type) {
    case "RECEIVE":
      return { tone: "good", title: "Stock added", amount: `+${formatQuantity(move.onHandDelta, unit)}`, why, notes, left };
    case "WASTE":
      return { tone: "bad", title: "Stock removed", amount: `−${formatQuantity(move.onHandDelta, unit)}`, why, notes, left };
    case "COUNT":
      return { tone: "info", title: "Stock counted", why, notes, left };
    case "POLICY":
      return { tone: "neutral", title: "Stock settings changed", why, notes, left };
    case "RESERVE":
      return { tone: "warn", title: "Kept aside for an order", why, notes, left };
    case "RELEASE":
      return { tone: "neutral", title: "Put back in stock", why, notes, left };
    case "CONSUME":
      return { tone: "info", title: "Sold", why, notes, left };
    default:
      return { tone: "neutral", title: sentence(move.type), why, notes, left };
  }
}
