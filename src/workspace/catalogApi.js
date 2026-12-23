import { confirmItemAccess } from './itemAccess';
import { assertSafeCatalogNumbers } from './catalogNumbers';
import { readPending } from './catalogPending';
import { request, session } from '../api';
import { beginCatalogInspection } from './catalogInspection';
const base = store => `/api/v1/merchant/stores/${encodeURIComponent(store)}`;
function call(store, path, options) {
  if (options?.method && options.method !== 'GET') {
    const marker = readPending(sessionStorage, session()?.user?.userId, store);
    if (marker && marker.key !== options.key) {
      return Promise.reject(Object.assign(new Error('Reconcile the pending command for this store before making another change.'), {status:409}));
    }
  }
  const observe = beginCatalogInspection(store, path);
  return request(path, { ...options, observe }).then(assertSafeCatalogNumbers).catch(async error => {
    if (path.startsWith('/api/v1/merchant/')) await confirmItemAccess(store, error);
    throw error;
  });
}
export const catalogApi = {
  finalizationResult: (store, id) => call(store, `${base(store)}/item-onboarding/${id}/result`),
  list: (store, page = 0) => call(store, `${base(store)}/items?page=${page}`),
  read: (store, id) => call(store, `${base(store)}/items/${id}`),
  stocks: (store, page = 0, needsAttentionFirst = false) => call(store,
    `${base(store)}/stock-units?${new URLSearchParams({ page, needsAttentionFirst })}`),
  stock: (store, id) => call(store, `${base(store)}/stock-units/${id}`),
  sections: (store, page = 0) => call(store, `${base(store)}/item-sections?page=${page}`),
  events: (store, id, page = 0) => call(store, `${base(store)}/items/${id}/events?page=${page}`),
  movements: (store, id, page = 0) => call(store, `${base(store)}/stock-units/${id}/movements?page=${page}`),
  command: (store, path, body, key, method = 'POST') => call(store, `${base(store)}${path}`, { method, body, key }),
  recover: (store, marker) => {
    if (marker.kind === 'publish') return call(store, `${base(store)}/item-onboarding/${marker.targetId}/result`);
    const path = marker.kind === 'stock' ? `/stock-units/${marker.targetId}/movements` : `/items/${marker.targetId}/events`;
    return call(store, `${base(store)}${path}?requestKey=${encodeURIComponent(marker.key)}`);
  },
  customer: (store, query = {}) => call(store, `/api/v1/catalog/stores/${store}/items?${new URLSearchParams(query)}`),
  customerPhoto: (store, id, photo, rendition = "thumbnail") => call(store,
    `/api/v1/catalog/stores/${store}/items/${id}/photos/${photo}?${new URLSearchParams({ rendition })}`, {raw:true}),
  customerDetail: (store, id) => call(store, `/api/v1/catalog/stores/${store}/items/${id}`),
};
