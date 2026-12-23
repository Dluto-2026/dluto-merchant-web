import React, { useEffect, useState } from "react";
import { Button, Card, ErrorBanner, Icon } from "../ui";
import { shopApi } from "./api";
import {
  Facts,
  Pager,
  Resource,
  Select,
  useResource,
  useAction,
  shopStatus,
} from "./shared";
import ShopPage, { reopenShop } from "./ShopPage";
import ItemsPage from "./ItemsPage";
import AdminPage from "./AdminPage";
import VendorCommercePage, { vendorPortalViews } from "./VendorCommercePage";
import VendorAlerts from "./VendorAlerts";
import { orderTime } from "./vendorCommerce";
import VendorNavigation, { PortalTitle, ShopStatusChip, roleLabel } from "./VendorNavigation";
import { itemApi } from "./itemsApi";
import "./workspace.css";
import "./vendor-portal.css";

export default function Workspace({
  route,
  navigate,
  onApplications,
  onStart,
  creating,
}) {
  const identity = useResource(shopApi.me, "identity");
  useEffect(() => {
    const revoked = (event) => {
      if (route.shopId === event.detail) {
        sessionStorage.setItem("merchant-notice", "You no longer have access to that shop, or it could not be found.");
        navigate("shops");
      }
    };
    window.addEventListener("merchant-shop-denied", revoked);
    return () => window.removeEventListener("merchant-shop-denied", revoked);
  }, [route.shopId, navigate]);
  return (
    <Resource resource={identity}>
      {(me) => route.shopId && route.view !== "admin" && route.view !== "invitations"
        ? <SelectedWorkspace key={route.shopId} route={route} me={me} navigate={navigate}
            onApplications={onApplications} onStart={onStart} creating={creating} />
        : <WorkspaceFrame route={route} me={me} navigate={navigate} onApplications={onApplications}
            onStart={onStart} creating={creating}>
            {route.view === "admin" ? me.admin ? <AdminPage /> : <p>Administrator access required.</p>
              : route.view === "invitations" ? <Invitations navigate={navigate} /> : <Shops navigate={navigate} />}
          </WorkspaceFrame>}
    </Resource>
  );
}

function SelectedWorkspace({ route, me, ...props }) {
  const [alertRevision, setAlertRevision] = useState(0);
  const [hoursSaved, setHoursSaved] = useState(false);
  const shop = useResource(() => shopApi.shop(route.shopId), `workspace-shop:${route.shopId}`);
  const catalog = useResource(() => itemApi.configuration(route.shopId), `workspace-catalog:${route.shopId}`);
  const store = shop.data ? { ...shop.data, catalogEnabled: ![403, 404, 503].includes(catalog.error?.status) } : null;
  const { navigate } = props;
  const reopen = useAction();
  const canReopen = store?.status === "CLOSE" && store.capabilities?.includes("REOPEN_SHOP");
  return <WorkspaceFrame route={route} me={me} store={store} {...props}>
    <Resource resource={shop}>{() => <>
      <div className="portal-context">
        <button type="button" onClick={() => navigate("shops")}>My shops</button>
        <Icon name="chevron" size={14} />
        <span>{store.name}</span>
        <ShopStatusChip shop={store} />
      </div>
      {store.status === "CLOSE" && <div className="portal-alert portal-alert-closed" role="status">
        <Icon name="lock" size={21} />
        <div>
          <strong>Shop closed</strong>
          <p>{canReopen
            ? "Customers can browse the menu but can’t place new orders until you reopen the shop."
            : "Customers can browse the menu but can’t place new orders. Ask the shop owner or a manager to reopen it."}</p>
        </div>
        {canReopen && <Button secondary loading={reopen.busy}
          onClick={() => reopen.run(async () => { await reopenShop(store); shop.reload(); })}>Reopen shop</Button>}
        {reopen.error && <div className="portal-alert-error"><ErrorBanner error={reopen.error} onReload={shop.reload} /></div>}
      </div>}
      <VendorAlerts key={route.shopId} storeId={route.shopId} revision={alertRevision}
        openOrders={route.view === "orders" ? undefined : () => navigate("orders", route.shopId)} />
      {route.view === "items" ? (
        <ItemsPage key={route.shopId} storeId={route.shopId} itemId={route.itemId} itemStep={route.itemStep} navigate={navigate} context={catalog} />
      ) : vendorPortalViews.includes(route.view) ? (
        <VendorCommercePage key={`${route.shopId}:${route.view}`} store={store}
          view={route.view} referenceId={route.itemId} navigate={navigate}
          onOrderDecision={() => setAlertRevision(value => value + 1)} />
      ) : (
        <ShopPage shop={store} view={route.view} reload={shop.reload}
          hoursSaved={hoursSaved} onHoursSaved={() => setHoursSaved(true)}
          onPortal={view => navigate(view, route.shopId)} />
      )}
    </>}</Resource>
  </WorkspaceFrame>;
}

function WorkspaceFrame({ route, me, store, navigate, onApplications, onStart, creating, children }) {
  return <div className="workspace-shell portal-workspace">
    <VendorNavigation route={route} store={store} admin={me.admin} navigate={navigate}
      onApplications={onApplications} onStart={onStart} creating={creating} />
    <main className="portal-main">{children}</main>
  </div>;
}

function Shops({ navigate }) {
  const [notice] = useState(() => {
    const text = sessionStorage.getItem("merchant-notice");
    sessionStorage.removeItem("merchant-notice");
    return text;
  });
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState("");
  const result = useResource(() => shopApi.shops(page, status, ""), `shops:${page}:${status}`);
  return <>
    <PortalTitle name="My shops" description="Choose a shop to see its orders, items and settings.">
      <Select label="Filter by status" value={status} onChange={value => { setStatus(value); setPage(0); }}>
        <option value="">All statuses</option>
        {["PENDING_ACTIVATION", "ACTIVE", "CLOSE", "SUSPENDED"].map(value =>
          <option key={value} value={value}>{shopStatus(value)}</option>)}
      </Select>
    </PortalTitle>
    {notice && <p className="content-todo" role="status">{notice}</p>}
    <Resource resource={result}>{data => <>
      {data.items.length === 0 ? <Card title={status ? "No shops match this status" : "No shops assigned yet"}>
        <p>{status ? "Choose another status to see more shops." : "Approved registrations and accepted invitations will appear here."}</p>
        {status && <Button className="portal-space" secondary onClick={() => { setStatus(""); setPage(0); }}>Clear filter</Button>}
      </Card> : <div className="portal-shop-grid">
        {data.items.map(shop => <Card key={shop.id} title={shop.name} className={shop.status === "CLOSE" ? "portal-shop-card portal-shop-card-closed" : "portal-shop-card"}
          action={<ShopStatusChip shop={shop} />}>
          <p className="portal-shop-address"><Icon name="pin" size={17} /> {shop.address || shop.zoneName || "Address unavailable"}</p>
          <div className="portal-shop-footer">
            <span>{roleLabel(shop.role)}</span>
            <Button onClick={() => navigate("shops", shop.id)}>Manage shop <Icon name="arrow" size={16} /></Button>
          </div>
        </Card>)}
      </div>}
      {(page > 0 || !data.paginationComplete) && <Pager page={page} setPage={setPage} data={data} />}
    </>}</Resource>
  </>;
}

function Invitations({ navigate }) {
  const [page, setPage] = useState(0),
    result = useResource(() => shopApi.inbox(page), `inbox:${page}`),
    action = useAction();
  return (
    <>
      <PortalTitle name="Manager invitations" description="Invitations sent to your verified login number appear here." />
      <ErrorBanner error={action.error} />
      <Resource resource={result}>
        {(data) => (
          <>
            {data.items.length === 0 && <div className="portal-empty"><span><Icon name="phone" size={23} /></span>
              <h2>No pending invitations</h2><p>Ask the shop owner to invite your login number.</p></div>}
            <div className="portal-panel-grid">
            {data.items.map((invite) => (
              <Card key={invite.id} title={invite.shopName}>
                <p className="portal-copy">Expires {orderTime(invite.expiresAt)}</p>
                <div className="workspace-actions">
                  <Button
                    loading={action.busy}
                    onClick={() =>
                      action.run(async () => {
                        await shopApi.accept(invite.id);
                        navigate("shops", invite.shopId);
                      })
                    }
                  >
                    Accept
                  </Button>
                  <Button
                    secondary
                    disabled={action.busy}
                    onClick={() =>
                      action.run(async () => {
                        await shopApi.decline(invite.id);
                        result.reload();
                      })
                    }
                  >
                    Decline
                  </Button>
                </div>
              </Card>
            ))}
            </div>
            {(page > 0 || !data.paginationComplete) && <Pager page={page} setPage={setPage} data={data} />}
          </>
        )}
      </Resource>
    </>
  );
}
