import { request } from '../api.js';
import { beginCatalogInspection } from './catalogInspection.js';

// A missing item or owner-only action does not establish that store membership was revoked.
export async function confirmItemAccess(storeId, failure) {
  if (![403, 404].includes(failure.status)) return;
  const path = `/api/v1/merchant/stores/${encodeURIComponent(storeId)}/item-configuration`;
  try {
    await request(path, {observe:beginCatalogInspection(storeId, path)});
  } catch (accessFailure) {
    if ([403, 404].includes(accessFailure.status)) {
      window.dispatchEvent(new CustomEvent('merchant-items-denied', {
        detail:{storeId,error:accessFailure},
      }));
    }
  }
}
