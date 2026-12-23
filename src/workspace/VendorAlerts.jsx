import React, { useEffect, useState } from "react";
import { Button, Icon } from "../ui";
import { orderTime, vendorCommerce } from "./vendorCommerce";

const POLL_INTERVAL_MS = 10_000;

export default function VendorAlerts({ storeId, openOrders, revision }) {
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    let active = true;
    let pending = false;
    let lastPollAt = -Infinity;
    async function load(refreshAfterDecision = false) {
      const now = performance.now();
      if (pending || now - lastPollAt < POLL_INTERVAL_MS) return;
      lastPollAt = now;
      pending = true;
      try {
        const data = await vendorCommerce.alerts(storeId, refreshAfterDecision);
        if (active) setSummary(data);
      } catch {
        if (active) setSummary(null);
      } finally {
        pending = false;
      }
    }
    const visible = () => { if (document.visibilityState === "visible") load(); };
    if (document.visibilityState === "visible") load(revision > 0);
    const timer = window.setInterval(visible, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", visible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [storeId, revision]);
  if (!summary?.waiting) return null;
  return <div className="portal-alert">
    <Icon name="clock" size={21} />
    <div role="status">
      <strong>{summary.waiting} {summary.waiting === 1 ? "order needs" : "orders need"} a decision.</strong>
      {summary.nearestDeadline && <p>Next deadline {orderTime(summary.nearestDeadline)}</p>}
    </div>
    {openOrders && <Button secondary onClick={openOrders}>Review orders</Button>}
  </div>;
}
