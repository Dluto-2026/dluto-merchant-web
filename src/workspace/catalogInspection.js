const MAX_ENTRIES = 30;
const MAX_PAYLOAD_CHARACTERS = 64 * 1024;
const PRIVATE_FIELD = /authorization|cookie|token|password|secret|otp|privatekey|drafturi|sourceuri|quarantine|bank|panNumber|signedurl/i;
const listeners = new Set();
let scope = null;
let generation = 0;
let entries = [];

export function redactCatalogValue(value) {
  if (Array.isArray(value)) return value.map(redactCatalogValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) =>
      [key, PRIVATE_FIELD.test(key) ? "[REDACTED]" : redactCatalogValue(item)]));
  }
  if (typeof value === "string" && (/s3:\/\//i.test(value) || /[?&](x-amz-|signature=|token=)/i.test(value))) {
    return "[REDACTED private URL]";
  }
  return value;
}

function payload(value) {
  const sanitized = redactCatalogValue(value);
  const text = JSON.stringify(sanitized, null, 2);
  if (text && text.length > MAX_PAYLOAD_CHARACTERS) {
    return { omitted: true, reason: "Payload exceeds inspector limit; this is not a complete contract example." };
  }
  return sanitized;
}

function notify() {
  for (const listener of listeners) listener(entries);
}

export function setCatalogInspection(storeId, enabled) {
  generation += 1;
  scope = enabled ? storeId : null;
  entries = [];
  notify();
}

export function subscribeCatalogInspection(listener) {
  listeners.add(listener);
  listener(entries);
  return () => listeners.delete(listener);
}

export function beginCatalogInspection(storeId, path) {
  const prefix = `/api/v1/merchant/stores/${encodeURIComponent(storeId)}/`;
  const merchantRoute = path.startsWith(prefix) && /^(item-configuration|item-onboarding|items|stock-units|item-sections)(\/|\?|$)/.test(path.slice(prefix.length));
  const customerPrefix = `/api/v1/catalog/stores/${encodeURIComponent(storeId)}/items`;
  const customerRoute = path === customerPrefix || path.startsWith(customerPrefix + '/') || path.startsWith(customerPrefix + '?');
  const allowed = merchantRoute || customerRoute;
  if (scope !== storeId || !allowed) return undefined;
  const capturedGeneration = generation;
  const logicalActionId = crypto.randomUUID();
  return exchange => {
    if (scope !== storeId || generation !== capturedGeneration) return;
    if ([403, 404].includes(exchange.status)) {
      // Fail closed even when denial is resource-specific; the user can opt in again.
      setCatalogInspection(storeId, false);
      return;
    }
    const entry = {
      ...exchange,
      id: crypto.randomUUID(), logicalActionId, storeId,
      request: payload(exchange.request), response: payload(exchange.response),
      backendRevision: "unknown", contractVersion: "existing item draft API",
    };
    entries = [entry, ...entries].slice(0, MAX_ENTRIES);
    notify();
  };
}

function shellQuote(value) {
  return `'${String(value).replaceAll("'", "'\\''")}'`;
}

export function catalogCurl(entry) {
  const requestText = JSON.stringify(entry.request);
  if (entry.request?.omitted || requestText?.includes('[REDACTED')) {
    return '# Request capture is incomplete or redacted. No executable curl can be exported.';
  }
  const lines = [`curl -X ${entry.method} ${shellQuote(entry.url)}`, "  -H 'Authorization: Bearer <ACCESS_TOKEN>'"];
  if (entry.requestHeaders["Content-Type"]) lines.push(`  -H ${shellQuote(`Content-Type: ${entry.requestHeaders["Content-Type"]}`)}`);
  if (entry.requestHeaders["Idempotency-Key"]) lines.push(`  -H ${shellQuote(`Idempotency-Key: ${entry.requestHeaders["Idempotency-Key"]}`)}`);
  if (entry.request?.multipart) {
    lines.push("  # Multipart metadata only: select the original file manually; this command is incomplete.");
  } else if (entry.request !== undefined) {
    lines.push(`  --data-raw ${shellQuote(JSON.stringify(entry.request))}`);
  }
  return lines.join(" \\\n");
}
