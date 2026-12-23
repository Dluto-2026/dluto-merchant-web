export function positiveInteger(value, maximum, label) {
  if (String(value).length > 20 || !/^[0-9]+$/.test(String(value))) throw new Error(`${label} must be a whole number.`);
  const number = BigInt(value);
  if (number < 1n || number > BigInt(maximum)) throw new Error(`${label} must be between 1 and ${maximum}.`);
  return Number(number);
}
export function priceMinor(value, maximum) {
  if (value.length > 20 || !/^\d+(?:\.\d{1,2})?$/.test(value)) throw new Error("Enter an INR price with at most two decimal places.");
  const [whole, decimal = ""] = value.split(".");
  const minor = BigInt(whole) * 100n + BigInt(decimal.padEnd(2, "0"));
  if (minor < 1n || minor > BigInt(maximum)) throw new Error("The price is outside the allowed range.");
  return Number(minor);
}
export function rupees(minor) {
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}
