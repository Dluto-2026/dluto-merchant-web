import { confirmItemAccess } from './itemAccess';
import { assertSafeCatalogNumbers } from './catalogNumbers';
import { readPending } from "./catalogPending";
import { request, session } from "../api";
import { beginCatalogInspection } from "./catalogInspection";

function scoped(storeId, path, options) {
  if (options?.method && options.method !== 'GET' && readPending(sessionStorage, session()?.user?.userId, storeId)) {
    return Promise.reject(Object.assign(new Error('Reconcile the pending catalog command for this store before editing drafts.'), {status:409}));
  }
  const observe = beginCatalogInspection(storeId, path);
  return request(path, { ...options, observe }).then(assertSafeCatalogNumbers).catch(async error => {
    await confirmItemAccess(storeId, error);
    throw error;
  });
}

const base = storeId => `/api/v1/merchant/stores/${encodeURIComponent(storeId)}`;
const draftPath = (storeId, id) => `${base(storeId)}/item-onboarding/${encodeURIComponent(id)}`;
export const itemApi = {
  configuration: storeId => scoped(storeId, `${base(storeId)}/item-configuration`),
  list: (storeId, { page = 0, status = "", q = "" } = {}) =>
    scoped(storeId, `${base(storeId)}/item-onboarding?${new URLSearchParams({ page, status, q })}`),
  start: (storeId, key) => scoped(storeId, `${base(storeId)}/item-onboarding`, { method: "POST", body: {}, key }),
  read: (storeId, id) => scoped(storeId, draftPath(storeId, id)),
  save: (storeId, id, body, key) =>
    scoped(storeId, `${draftPath(storeId, id)}/details`, { method: "PATCH", body, key }),
  variant: (storeId, id, variantId, body, key) => scoped(storeId,
    `${draftPath(storeId, id)}/variants${variantId ? `/${encodeURIComponent(variantId)}` : ""}`,
    { method: variantId ? "PATCH" : "POST", body, key }),
  removeVariant: (storeId, id, variantId, body, key) => scoped(storeId,
    `${draftPath(storeId, id)}/variants/${encodeURIComponent(variantId)}`, { method: "DELETE", body, key }),
  selling: (storeId, id, body, key) => scoped(storeId, `${draftPath(storeId, id)}/selling-setup`, { method: "PATCH", body, key }),
  uploadPhoto: (storeId, id, version, file, key) => {
    const body = new FormData(); body.append("expectedVersion", String(version)); body.append("file", file);
    return scoped(storeId, `${draftPath(storeId, id)}/photos`, { method: "POST", body, key });
  },
  orderPhotos: (storeId, id, body, key) => scoped(storeId, `${draftPath(storeId, id)}/photos/order`, { method: "PUT", body, key }),
  removePhoto: (storeId, id, photoId, body, key) => scoped(storeId,
    `${draftPath(storeId, id)}/photos/${encodeURIComponent(photoId)}`,
    { method: "DELETE", body, key, retryKeyedNetworkFailure: true }),
  retryPhoto: (storeId, id, photoId, body, key) => scoped(storeId,
    `${draftPath(storeId, id)}/photos/${encodeURIComponent(photoId)}/retry`, { method: "POST", body, key }),
  preview: (storeId, id, photoId, rendition = "thumbnail") => scoped(storeId,
    `${draftPath(storeId, id)}/photos/${encodeURIComponent(photoId)}/preview?${new URLSearchParams({ rendition })}`, { raw: true }),
  history: (storeId, id, page = 0) =>
    scoped(storeId, `${draftPath(storeId, id)}/history?${new URLSearchParams({ page })}`),
};
