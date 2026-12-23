import React, { useEffect, useRef, useState } from "react";
import { Button, ErrorBanner, Icon } from "../ui";

export const shopStatus = value => ({
  ACTIVE: "Active", CLOSE: "Explicitly closed", PENDING_ACTIVATION: "Pending activation", SUSPENDED: "Suspended",
}[value] || value);

export const shopAvailability = shop => shop.status === "CLOSE" ? "Shop closed" : ({
  OPEN: "Open now", OUTSIDE_HOURS: "Closed · outside operating hours", CLOSE: "Shop closed",
  SUSPENDED: "Suspended", PENDING_ACTIVATION: "Pending activation",
  SCHEDULE_NOT_CONFIGURED: "Schedule migration required",
}[shop.availabilityReason] || "Availability unavailable");

// A scope change immediately hides the previous result; late responses cannot leak across shops.
export function useResource(load, scope, { keepDataOnReload = false } = {}) {
  const [state, setState] = useState({ scope: null, data: null, error: null });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setState(previous => ({
      scope, data: keepDataOnReload && previous.scope === scope ? previous.data : null,
      error: null, refreshing: true,
    }));
    Promise.resolve()
      .then(load)
      .then(data => active && setState({ scope, data, error: null, refreshing: false }))
      .catch(error => {
        if (!active) return;
        setState(previous => ({
          scope, error, refreshing: false,
          data: keepDataOnReload && previous.scope === scope && (!error.status || error.status >= 500)
            ? previous.data : null,
        }));
      });
    return () => {
      active = false;
    };
  }, [scope, revision, keepDataOnReload]);
  const visible = state.scope === scope ? state : { data: null, error: null };
  return { ...visible, reload: () => setRevision((value) => value + 1) };
}
export function Resource({ resource, name, children }) {
  if (resource.error && resource.data) return <>
    <ErrorBanner error={resource.error} onReload={resource.reload} />
    <p role="status">Showing the last loaded results.</p>
    {children(resource.data)}
  </>;
  if (resource.error && name) {
    return <section className="portal-catalog-read-state" role="alert">
      <Icon name="info" size={22} />
      <div><h3>Couldn’t load {name}</h3>
        <p>{resource.error.status ? resource.error.message : "Check your connection and retry."}</p></div>
      <Button secondary onClick={resource.reload}>Retry</Button>
    </section>;
  }
  if (resource.error)
    return (
      <>
        <ErrorBanner error={resource.error} />
        <Button secondary onClick={resource.reload}>
          Retry
        </Button>
      </>
    );
  if (!resource.data) return name ? <p className="portal-loading" role="status">Loading {name}…</p> : <p role="status">Loading…</p>;
  return children(resource.data);
}
export function Pager({ page, setPage, data }) {
  return (
    <div className="workspace-actions">
      <Button secondary disabled={page === 0} onClick={() => setPage(page - 1)}>
        Previous
      </Button>
      <span>Page {page + 1}</span>
      <Button
        secondary
        disabled={data.paginationComplete}
        onClick={() => setPage(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}
export function Select({ label, value, onChange, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}
export function Facts({ values }) {
  return (
    <dl className="workspace-facts">
      {Object.entries(values).map(([key, value]) => (
        <React.Fragment key={key}>
          <dt>{key}</dt>
          <dd>{value ?? "—"}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
export function DataFields({ value }) {
  if (Array.isArray(value))
    return (
      <div>
        {value.map((item, index) => (
          <div key={index}>
            <DataFields value={item} />
          </div>
        ))}
      </div>
    );
  if (value && typeof value === "object")
    return (
      <dl className="workspace-facts">
        {Object.entries(value).map(([key, item]) => (
          <React.Fragment key={key}>
            <dt>{key}</dt>
            <dd>
              <DataFields value={item} />
            </dd>
          </React.Fragment>
        ))}
      </dl>
    );
  return <span>{value == null ? "—" : String(value)}</span>;
}
export function useAction() {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(null);
  async function run(action) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (error) {
      setError(error);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function ItemPager({ page, setPage, data }) {
  return <nav className="workspace-actions" aria-label="Item pagination">
    <Button secondary disabled={page === 0} onClick={() => setPage(page - 1)}>Previous page</Button>
    <span>Page {page + 1} of {Math.max(1, data.totalPages)}</span>
    <Button secondary disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Next page</Button>
  </nav>;
}
