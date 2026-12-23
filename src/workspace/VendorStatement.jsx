import React, { useState } from "react";
import { Button, Card, Field } from "../ui";
import { Facts, Resource, useResource } from "./shared";
import { money, statementCsv, statementRangeError, vendorCommerce } from "./vendorCommerce";
import LedgerTransactions from "./LedgerTransactions";
import { groupTransactions } from "./settlementsView";

const ROWS = 30;
const todayInIndia = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata",
  year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default function VendorStatement({ storeId }) {
  const today = todayInIndia();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [through, setThrough] = useState(today);
  const [range, setRange] = useState(null);
  const rangeError = statementRangeError(from, through, today);
  return <Card title="Settlement statement" description="Select up to 93 calendar days. Dates use India Standard Time.">
    <form className="portal-controls" onSubmit={event => { event.preventDefault(); if (!rangeError) setRange({ from, through }); }}>
      <Field label="From" type="date" value={from} onChange={setFrom} max={through} aria-required />
      <Field label="Through" type="date" value={through} onChange={setThrough} min={from} max={today} aria-required />
      <Button type="submit" disabled={Boolean(rangeError)}>View statement</Button>
    </form>
    {rangeError && <p className="portal-form-error" role="status">{rangeError}</p>}
    {range && <StatementResult key={`${range.from}:${range.through}`} storeId={storeId} range={range} />}
  </Card>;
}

function StatementResult({ storeId, range }) {
  const [page, setPage] = useState(0);
  const resource = useResource(() => vendorCommerce.statement(storeId, range), `statement:${storeId}:${range.from}:${range.through}`);
  return <Resource resource={resource}>{statement => <>
    <Facts values={{ "Statement dates": `${statement.from} to ${statement.through}`,
      "Opening balance": money(statement.openingBalanceMinor), "Closing balance": money(statement.closingBalanceMinor) }} />
    <Button secondary onClick={() => download(statement)}>Download statement CSV</Button>
    {!statement.entries.length && <p>No ledger entries in this range.</p>}
    <LedgerTransactions entries={transactionsOnPage(statement.entries, page)} storeId={storeId} />
    {transactionCount(statement.entries) > ROWS && <div className="workspace-actions">
      <Button secondary disabled={page === 0} onClick={() => setPage(page - 1)}>Previous page</Button>
      <span>Page {page + 1}</span>
      <Button secondary disabled={(page + 1) * ROWS >= transactionCount(statement.entries)} onClick={() => setPage(page + 1)}>Next page</Button>
    </div>}
  </>}</Resource>;
}

// A page holds whole transactions: an order's sale and commission are never split across two pages.
const transactionCount = entries => groupTransactions(entries).length;
const transactionsOnPage = (entries, page) => groupTransactions(entries).slice(page * ROWS, (page + 1) * ROWS).flatMap(group => group.parts);

function download(statement) {
  const url = URL.createObjectURL(new Blob([statementCsv(statement)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `settlement-${statement.from}-${statement.through}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
