import { request } from "../api";
import { shopAccessLost } from "./accessRules";
const base = "/api/v1/merchant";
const query = (values) =>
  new URLSearchParams(
    Object.entries(values).filter(([, value]) => value !== "" && value != null),
  );
function scoped(path, options) {
  return request(`${base}${path}`, options).catch((error) => {
    const shopId = path.match(/^\/shops\/([0-9a-f-]+)/i)?.[1];
    if (shopId && shopAccessLost(error.status, options?.method, path))
      window.dispatchEvent(
        new CustomEvent("merchant-shop-denied", { detail: shopId }),
      );
    throw error;
  });
}
const get = (path, values = {}) => scoped(`${path}?${query(values)}`);
const post = (path, body, key) => scoped(path, { method: "POST", body, key });
const patch = (path, body) => scoped(path, { method: "PATCH", body });
export const shopApi = {
  me: () => get("/me"),
  shops: (page, status, zoneId) => get("/shops", { page, status, zoneId }),
  shop: (id) => get(`/shops/${id}`),
  operations: (id, body) => patch(`/shops/${id}/operations`, body),
  financial: (id) => get(`/shops/${id}/financial-profile`),
  close: (id, body) => post(`/shops/${id}/close`, body),
  reopen: (id, body) => post(`/shops/${id}/reopen`, body),
  members: (id, page) => get(`/shops/${id}/members`, { page }),
  member: (id, memberId, body) =>
    patch(`/shops/${id}/members/${memberId}`, body),
  invites: (id, page) => get(`/shops/${id}/invitations`, { page }),
  invite: (id, phoneNumber, key) =>
    post(`/shops/${id}/invitations`, { phoneNumber }, key),
  cancel: (id, inviteId) => post(`/shops/${id}/invitations/${inviteId}/cancel`),
  inbox: (page) => get("/invitations", { page }),
  accept: (id) => post(`/invitations/${id}/accept`),
  decline: (id) => post(`/invitations/${id}/decline`),
};
export const adminApi = {
  queue: (status, page) => get("/reviews", { status, page }),
  step: (id, step) => get(`/reviews/${id}/steps/${step}`),
  file: (id, fileId) =>
    request(`${base}/reviews/${id}/files/${fileId}`, { raw: true }),
  decide: (id, body, key) => post(`/reviews/${id}`, body, key),
  provision: (id) => post(`/admin/applications/${id}/shop`),
  shops: (page, status, zoneId) =>
    get("/admin/shops", { page, status, zoneId }),
  shop: (id, body) => patch(`/admin/shops/${id}`, body),
  zones: (page) => get("/admin/zones", { page }),
  createZone: (body) => post("/admin/zones", body),
  zone: (id, body) => patch(`/admin/zones/${id}`, body),
};
