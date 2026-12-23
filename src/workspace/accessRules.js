// A 403 or 404 while *reading* a shop means access to it is gone. The same status on an action (close, reopen, publish...) only means
// that action was refused: staying on the page lets the person read why.
export function shopAccessLost(status, method, path = "") {
  if (status !== 403 && status !== 404) return false;
  const verb = String(method ?? "GET").toUpperCase();
  return verb === "GET" && /^\/shops\/[0-9a-f-]+\/?$/i.test(String(path).split("?")[0]);
}
