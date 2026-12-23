// JSON numbers outside JavaScript's integer range cannot be used as command identities or versions.
export function assertSafeCatalogNumbers(value) {
  if (typeof value === 'number' && Number.isInteger(value) && !Number.isSafeInteger(value)) {
    throw new Error('This catalog response contains an integer outside the supported browser range. No command was sent.');
  }
  if (Array.isArray(value)) {
    value.forEach(assertSafeCatalogNumbers);
  } else if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    Object.values(value).forEach(assertSafeCatalogNumbers);
  }
  return value;
}

export function rupeeInputToPaise(input = "") {
  const value = input.trim();
  if (!value) return undefined;
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const [rupees, fraction = ""] = value.split(".");
  const cents = BigInt(rupees) * 100n + BigInt(fraction.padEnd(2, "0"));
  return cents <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cents) : null;
}
