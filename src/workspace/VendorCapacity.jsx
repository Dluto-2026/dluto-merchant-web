import React, { useEffect, useState } from "react";
import { Button, Card, ErrorBanner, Field, Notice } from "../ui";
import { Resource, Select, useAction, useResource } from "./shared";
import { orderTime, vendorCommerce } from "./vendorCommerce";

export default function VendorCapacity({ storeId }) {
  const resource = useResource(() => vendorCommerce.capacity(storeId), `capacity:${storeId}`);
  if (resource.error?.status === 404) {
    return <Notice>Order capacity controls are unavailable for this shop.</Notice>;
  }
  return <Resource resource={resource} name="capacity settings">{data =>
    <CapacityForm key={`${storeId}:${data.version}`} storeId={storeId} initial={data} reload={resource.reload} />}
  </Resource>;
}

function CapacityForm({ storeId, initial, reload }) {
  const [prep, setPrep] = useState(String(initial.prepMinutes));
  const [pause, setPause] = useState("30");
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(initial);
  const action = useAction();
  const validPrep = /^\d+$/.test(prep) && Number(prep) >= 1 && Number(prep) <= 180;
  const pauseEndsAt = Date.parse(saved.pausedUntil);
  const paused = pauseEndsAt > Date.now();

  useEffect(() => {
    if (!Number.isFinite(pauseEndsAt)) return;
    function clearExpiredPause() {
      if (Date.now() >= pauseEndsAt) {
        setSaved(current => Date.parse(current.pausedUntil) === pauseEndsAt
          ? { ...current, pausedUntil: null } : current);
      }
    }
    const timer = window.setTimeout(clearExpiredPause, Math.max(0, pauseEndsAt - Date.now()));
    document.addEventListener("visibilitychange", clearExpiredPause);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", clearExpiredPause);
    };
  }, [pauseEndsAt]);

  function save(changes) {
    action.run(async () => {
      setNotice("");
      const capacity = await vendorCommerce.updateCapacity(storeId, { expectedVersion: saved.version, ...changes });
      setSaved(capacity);
      setPrep(String(capacity.prepMinutes));
      setNotice("Shop capacity updated.");
    });
  }
  const uncertain = Boolean(action.error && (!action.error.status || action.error.status >= 500 || action.error.status === 409));
  return <>
    <ErrorBanner error={action.error} />
    {action.error && <Button secondary className="portal-panel-retry" disabled={action.busy} onClick={reload}>Check saved settings</Button>}
    {notice && <p role="status" className="item-success">{notice}</p>}
    <div className="portal-panel-grid">
      <Card title="Default preparation time" description="Used for new orders.">
        <p className="portal-key-value">{saved.prepMinutes}<small> min</small></p>
        {saved.canEditPrep ? <form onSubmit={event => {
          event.preventDefault();
          if (validPrep && !uncertain) save({ prepMinutes: Number(prep) });
        }}>
          <fieldset className="portal-controls" disabled={action.busy || uncertain}>
            <Field label="Default prep minutes" type="number" inputMode="numeric" value={prep} onChange={setPrep}
              min={1} max={180} step={1} />
            <Button type="submit" disabled={!validPrep || Number(prep) === saved.prepMinutes}>Save prep time</Button>
          </fieldset>
        </form> : <p className="portal-copy">Shop owners can change the default.</p>}
      </Card>
      <Card title="Incoming orders" action={<span className={`portal-chip portal-chip-${paused ? "amber" : "neutral"}`}>
        {paused ? "Paused" : "No pause"}
      </span>}>
        <p className="portal-copy">{paused ? `New orders are paused until ${orderTime(saved.pausedUntil)}.`
          : saved.canPause ? "Pause incoming orders when your team needs time to catch up."
            : "Temporary pauses are available when the shop is active."}</p>
        <p className="portal-copy">Orders already placed stay in your queue.</p>
        {saved.canPause && <fieldset className="portal-controls" disabled={action.busy || uncertain}>
          <Select label="Pause duration" value={pause} onChange={setPause}>
            {[15, 30, 60, 120].map(minutes => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
          </Select>
          <Button secondary onClick={() => save({ pauseMinutes: Number(pause) })}>{paused ? "Reset pause duration" : "Pause new orders"}</Button>
          {paused && <Button onClick={() => save({ pauseMinutes: 0 })}>Resume new orders</Button>}
        </fieldset>}
      </Card>
    </div>
  </>;
}
