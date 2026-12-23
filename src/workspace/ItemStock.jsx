import React from "react";
import { Button, Card } from "../ui";
import { availableStock, stockHealth, stockQuantity } from "./stockBalance.js";

export function CatalogStockSummary({ inventory }) {
  if (!inventory) return <p className="portal-stock-context">Stock details unavailable</p>;
  const { pools, untrackedSellingOptions } = inventory;
  if (!pools.length) return <p className="portal-stock-context">
    {untrackedSellingOptions ? "Stock not tracked" : "No linked stock pools"}
  </p>;
  return <>
    <ul className="portal-stock-summary" aria-label="Inventory">
      {pools.slice(0, 2).map(pool => <li key={pool.id}>
        <StockBadge pool={pool} />
        {pools.length > 1 && <span>{pool.name}</span>}
        <strong>{stockQuantity(availableStock(pool), pool.baseUnit)} available</strong>
        {pool.reserved > 0 && <span>{stockQuantity(pool.reserved, pool.baseUnit)} reserved</span>}
      </li>)}
    </ul>
    {pools.length > 2 && <p className="portal-stock-context">{pools.length - 2} more in item inventory</p>}
    {untrackedSellingOptions > 0 && <p className="portal-stock-context">
      {untrackedSellingOptions} {untrackedSellingOptions === 1 ? "selling option has" : "selling options have"} no stock tracking
    </p>}
  </>;
}

export function ItemStock({ inventory, onManage }) {
  return <Card title="Inventory" description={inventory?.pools.length > 0 ? "Balances are for physical stock pools. Selling options can share a pool." : undefined}>
    {!inventory?.pools.length ? <>
      <CatalogStockSummary inventory={inventory} />
      {inventory?.untrackedSellingOptions > 0 &&
        <p className="portal-copy">Availability is manual. Use Pause or Resume under Selling options to update it.</p>}
    </> : <>
      <ul className="portal-activity">
        {inventory.pools.map(pool => <li key={pool.id} className="portal-activity-row">
          <div>
            <strong>{pool.name}</strong>
            <p>{stockQuantity(availableStock(pool), pool.baseUnit)} available · {stockQuantity(pool.onHand, pool.baseUnit)} on hand</p>
            <p>{stockQuantity(pool.reserved, pool.baseUnit)} reserved · {stockQuantity(pool.safetyBuffer, pool.baseUnit)} buffer</p>
          </div>
          <StockBadge pool={pool} />
          <Button secondary aria-label={`Manage stock for ${pool.name}`} onClick={() => onManage(pool.id)}>Manage stock</Button>
        </li>)}
      </ul>
      {inventory.untrackedSellingOptions > 0 && <p className="portal-stock-context">
        {inventory.untrackedSellingOptions} {inventory.untrackedSellingOptions === 1 ? "selling option has" : "selling options have"} no stock tracking
      </p>}
    </>}
  </Card>;
}

export function StockBadge({ pool }) {
  const { label, tone } = stockHealth(pool);
  return <span className={`portal-chip portal-chip-${tone}`}>{label}</span>;
}
