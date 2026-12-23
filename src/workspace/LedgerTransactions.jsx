import React, { useEffect, useState } from "react";
import { Button } from "../ui";
import { money, orderTime, vendorCommerce } from "./vendorCommerce";
import { entryLabel, groupTransactions, itemLabel, optionLabels } from "./settlementsView";

/**
 * The ledger as transactions: one card per order holding its sale, the commission taken on it and any refund, with what it came to;
 * a payout is a card of its own. A debit (commission, refund, payout) is red with a minus sign, a credit is plain. An order's card
 * opens to show what was ordered; the items are read when it is opened, from the shop's own order, which names no customer.
 */
export default function LedgerTransactions({ entries, storeId }) {
  const groups = groupTransactions(entries);
  return <ul className="portal-txns">
    {groups.map(group => <li key={group.key} className="portal-txn">
      <div className="head">
        <span className="who"><strong>{group.type === "PAYOUT" ? "Payout" : group.orderTag ? `Order #${group.orderTag}` : "Order"}</strong>
          <time dateTime={group.at}>{orderTime(group.at)}</time></span>
        <strong className={`net${group.netMinor < 0 ? " debit" : ""}`}>{signed(group.netMinor)}</strong>
      </div>
      {group.type === "ORDER" && <>
        <ul className="parts">
          {group.parts.map(part => <li key={part.entryId}>
            <span>{entryLabel[part.kind] ?? part.kind}</span>
            <span className={part.amountMinor < 0 ? "debit" : ""}>{signed(part.amountMinor)}</span>
          </li>)}
        </ul>
        {storeId && <OrderedItems storeId={storeId} subOrderId={group.key} />}
      </>}
    </li>)}
  </ul>;
}

function OrderedItems({ storeId, subOrderId }) {
  const [opened, setOpened] = useState(false);
  return <details className="portal-txn-items" onToggle={event => event.currentTarget.open && setOpened(true)}>
    <summary>What was ordered</summary>
    {opened && <Items storeId={storeId} subOrderId={subOrderId} />}
  </details>;
}

function Items({ storeId, subOrderId }) {
  const [state, setState] = useState({ loading: true, order: null, error: null, tries: 0 });
  useEffect(() => {
    let live = true;
    setState(previous => ({ ...previous, loading: true, error: null }));
    vendorCommerce.detail(storeId, subOrderId)
      .then(order => live && setState(previous => ({ ...previous, loading: false, order })))
      .catch(error => live && setState(previous => ({ ...previous, loading: false, error })));
    return () => { live = false; };
  }, [storeId, subOrderId, state.tries]);

  if (state.loading) return <p className="portal-muted-note" role="status">Loading items…</p>;
  if (state.error) return <p className="portal-form-error" role="alert">Couldn’t load the items.
    {" "}<Button secondary onClick={() => setState(previous => ({ ...previous, tries: previous.tries + 1 }))}>Retry</Button></p>;
  const lines = state.order?.lines ?? [];
  return <div className="items">
    {lines.length === 0 ? <p className="portal-muted-note">No items are recorded for this order.</p> : <ul>
      {lines.map(line => <li key={line.lineId}>
        <span><strong>{itemLabel(line)}</strong>
          {optionLabels(line).map(label => <small key={label}>{label}</small>)}</span>
        <span>{money(line.lineTotalMinor)}</span>
      </li>)}
    </ul>}
    {state.order?.note && <p className="portal-muted-note">Customer’s note: {state.order.note}</p>}
  </div>;
}

const signed = paise => paise < 0 ? `−${money(-paise)}` : `+${money(paise)}`;
