export function pendingStorageKey(account, storeId) {
  return `catalog-pending:${account}:${storeId}`;
}
export function readPending(storage, account, storeId) {
  const key = pendingStorageKey(account, storeId);
  try {
    const marker = JSON.parse(storage.getItem(key) || 'null');
    if (!marker) return null;
    if (marker.account !== account || marker.storeId !== storeId || typeof marker.key !== 'string'
      || !['item','stock','publish'].includes(marker.kind) || !Number.isSafeInteger(marker.expectedVersion)
      || marker.expectedVersion < 0 || !marker.targetId) {
      storage.removeItem(key);
      return null;
    }
    return marker;
  } catch {
    storage.removeItem(key);
    return null;
  }
}
export function confirmedReceipt(marker, response) {
  const receipt = response?.result || response;
  if (!receipt || receipt.state === 'UNRESOLVED' || receipt.requestKey !== marker.key) return null;
  return receipt;
}

// A delayed completion must not clear a newer command created after receipt recovery.
export function clearPending(storage, account, storeId, requestKey) {
  const current = readPending(storage, account, storeId);
  if (!current || current.key !== requestKey) return false;
  storage.removeItem(pendingStorageKey(account, storeId));
  return true;
}
