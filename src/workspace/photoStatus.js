// Pure presentation rules for item photo states. A scan rejection is final for its file, so the
// screen must not offer a retry that the server would refuse.
const LABELS = { PENDING_SCAN: "Waiting for a security scan", PROCESSING: "Preparing photo", READY: "Ready", FAILED: "Photo could not be prepared" };

export function isScanRejected(photo) {
  return photo.status === "FAILED" && photo.failure === "SCAN_REJECTED";
}

export function photoStatusLabel(photo) {
  if (isScanRejected(photo)) return "Rejected by security scan";
  return LABELS[photo.status] || photo.status;
}

export function photoGuidance(photo) {
  if (isScanRejected(photo)) return "This file was rejected by security scanning. Remove it and add a different photo.";
  if (photo.status === "FAILED") return "Try a different photo, or request another check. A new check still requires a clean security scan.";
  return null;
}

export function canRequestAnotherCheck(photo) {
  return ["FAILED", "PENDING_SCAN"].includes(photo.status) && !isScanRejected(photo);
}
