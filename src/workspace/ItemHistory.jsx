import React from "react";
import { describeEvent, describeMovement } from "./historyText";
import { orderTime } from "./vendorCommerce";

const marks = { good: "✓", info: "i", warn: "!", bad: "×", neutral: "•" };

function Timeline({ label, rows, empty }) {
  if (!rows.length) return <p className="portal-history-empty">{empty}</p>;
  return <ol className="portal-history" aria-label={label}>
    {rows.map(row => <li key={row.key} className={`portal-history-row tone-${row.tone}`}>
      <span className="portal-history-mark" aria-hidden="true">{marks[row.tone]}</span>
      <div className="portal-history-body">
        <div className="portal-history-head">
          <strong>{row.title}</strong>
          {row.amount && <span className="portal-history-amount">{row.amount}</span>}
        </div>
        {row.notes?.map(note => <p key={note}>{note}</p>)}
        {row.left && <p className="portal-history-left">{row.left}</p>}
        <time dateTime={row.at}>{orderTime(row.at) ?? ""}</time>
      </div>
    </li>)}
  </ol>;
}

export function ItemEventTimeline({ events, names }) {
  const rows = events.map(event => ({
    key: event.id, at: event.createdAt,
    ...describeEvent(event, names, value => orderTime(value) ?? String(value)),
  }));
  return <Timeline label="Item history, newest first" rows={rows} empty="Nothing has changed on this item yet." />;
}

export function StockTimeline({ movements, unit }) {
  if (!movements.length) return <p className="portal-history-empty">No stock changes yet.</p>;
  return <ol className="portal-stock-log" aria-label="Stock history, newest first">
    {movements.map(move => {
      const row = describeMovement(move, unit);
      return <li key={move.id} className={`portal-stock-row tone-${row.tone}`}>
        <span className="portal-history-mark" aria-hidden="true">{marks[row.tone]}</span>
        <div className="portal-stock-main">
          <strong>{row.title}</strong>
          <span className="portal-stock-meta">
            {row.why && <span className="portal-stock-why">{row.why}</span>}
            <time dateTime={move.createdAt}>{orderTime(move.createdAt) ?? ""}</time>
          </span>
          {row.notes?.map(note => <p key={note} className="portal-stock-note">“{note}”</p>)}
        </div>
        <div className="portal-stock-side">
          {row.amount && <strong className="portal-history-amount">{row.amount}</strong>}
          <span>{row.left}</span>
        </div>
      </li>;
    })}
  </ol>;
}
