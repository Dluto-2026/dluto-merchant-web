import React, { useState } from "react";
import { Button, Icon } from "../ui";
import { shopApi } from "./api";
import { shopAvailability, useResource } from "./shared";

const operations = [
  ["shops", "Home", "pin"],
  ["orders", "Orders", "document"],
  ["items", "Items & stock", "image"],
  ["capacity", "Pause & prep time", "clock"],
  ["feedback", "Customer reviews", "check"],
  ["settlements", "Earnings & payouts", "document"],
  ["support", "Help", "info"],
];

export function roleLabel(role) {
  return ({ OWNER: "Owner", MANAGER: "Manager" })[role] ?? role;
}

export function ShopStatusChip({ shop }) {
  const closed = shop.status === "CLOSE" || ["CLOSE", "OUTSIDE_HOURS"].includes(shop.availabilityReason);
  const tone = closed ? "red" : shop.availabilityReason === "OPEN" ? "green" : "neutral";
  return <span className={`portal-chip portal-chip-${tone}`}>
    <span className="portal-status-dot" aria-hidden="true" />{shopAvailability(shop)}
  </span>;
}

export function PortalTitle({ name, description, children }) {
  return <header className="portal-title">
    <div><h1>{name}</h1>{description && <p>{description}</p>}</div>
    {children && <div className="portal-title-actions">{children}</div>}
  </header>;
}

export default function VendorNavigation({ route, store, admin, navigate, onApplications, onStart, creating }) {
  const [expanded, setExpanded] = useState(false);
  const selected = route.view?.startsWith("support-") ? "support" : route.view;
  const sections = store ? operations.filter(([view]) => view !== "items" || store.catalogEnabled) : [];
  if (store?.capabilities.includes("MANAGE_TEAM")) sections.push(["team", "Team", "shield"]);
  if (store?.capabilities.includes("READ_FINANCIAL_PROFILE")) sections.push(["bank", "Bank account", "lock"]);

  const go = (view, shopId) => {
    if (navigate(view, shopId) !== false) setExpanded(false);
  };
  return <aside className="portal-sidebar">
    <div className="portal-sidebar-top">
      <div className="portal-sidebar-label">Merchant workspace</div>
      <Button secondary className="portal-menu-toggle" aria-expanded={expanded} aria-controls="vendor-navigation"
        onClick={() => setExpanded(value => !value)}>
        {expanded ? "Close menu" : "Menu"} <Icon name={expanded ? "close" : "chevron"} size={16} />
      </Button>
    </div>
    <nav id="vendor-navigation" aria-label="Merchant workspace" data-open={expanded}>
      {!store && <NavItem label="My shops" icon="pin" selected={selected === "shops" || !selected} onClick={() => go("shops")} />}
      {store && <>
        <ShopSwitcher key={store.id} store={store} onSelect={shopId => go("shops", shopId)} />
        <div className="portal-sidebar-group">
          {sections.map(([view, label, icon]) => <NavItem key={view} label={label} icon={icon} selected={selected === view}
            onClick={() => go(view, store.id)} />)}
        </div>
        <NavItem label="All shops" icon="back" onClick={() => go("shops")} />
      </>}
      <div className="portal-sidebar-group portal-account-nav">
        <NavItem label="My invitations" icon="phone" selected={selected === "invitations"} onClick={() => go("invitations")} />
        <NavItem label="My applications" icon="document" onClick={onApplications} />
        {admin && <NavItem label="Administration" icon="shield" selected={selected === "admin"} onClick={() => go("admin")} />}
      </div>
      <Button className="portal-register" loading={creating} onClick={onStart}><Icon name="plus" size={17} /> New registration</Button>
    </nav>
  </aside>;
}

function NavItem({ label, icon, selected, onClick }) {
  return <button type="button" className="portal-nav-item" aria-current={selected ? "page" : undefined} onClick={onClick}>
    <Icon name={icon} size={17} /> <span>{label}</span>
  </button>;
}

function ShopSwitcher({ store, onSelect }) {
  const result = useResource(() => shopApi.shops(0, "", ""), "portal-assigned-shops");
  const others = (result.data?.items ?? []).filter(shop => shop.id !== store.id);
  return <div className="portal-shop-picker">
    <span className="portal-shop-avatar" aria-hidden="true">{store.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase()}</span>
    <div className="portal-shop-picker-content">
      <label>
        <span className="portal-shop-picker-label">Current shop</span>
        <select value={store.id} onChange={event => onSelect(event.target.value)}>
          <option value={store.id}>{store.name}</option>
          {others.map(shop => <option key={shop.id} value={shop.id}>{shop.name}</option>)}
        </select>
      </label>
      <small>{roleLabel(store.role)}</small>
    </div>
  </div>;
}
