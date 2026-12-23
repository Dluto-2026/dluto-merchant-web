import React, { useState } from "react";
import { Button, Card, ErrorBanner, Field } from "../ui";
import { adminApi } from "./api";
import {
  Facts,
  Pager,
  Resource,
  Select,
  useResource,
  useAction,
  shopStatus,
} from "./shared";
async function allZones() {
  const items = [];
  for (let page = 0; ; page++) {
    const value = await adminApi.zones(page);
    items.push(...value.items);
    if (value.paginationComplete) return items;
  }
}
export default function AdminShopsPage() {
  const [page, setPage] = useState(0),
    [status, setStatus] = useState(""),
    [zoneId, setZoneId] = useState("");
  const shops = useResource(
      () => adminApi.shops(page, status, zoneId),
      `admin-shops:${page}:${status}:${zoneId}`,
    ),
    zones = useResource(allZones, "all-zones");
  return (
    <>
      <ZoneManagement reloadZones={zones.reload} />
      <Card title="Shop directory">
        <div className="two-columns">
          <Select
            label="Status filter"
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            {["PENDING_ACTIVATION", "ACTIVE", "CLOSE", "SUSPENDED"].map((item) => (
              <option key={item} value={item}>{shopStatus(item)}</option>
            ))}
          </Select>
          <Select
            label="Zone filter"
            value={zoneId}
            onChange={(value) => {
              setZoneId(value);
              setPage(0);
            }}
          >
            <option value="">All zones</option>
            {zones.data?.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name}
              </option>
            ))}
          </Select>
        </div>
        <Resource resource={zones}>
          {(options) => (
            <Resource resource={shops}>
              {(data) => (
                <>
                  {data.items.length === 0 && <p>No matching shops.</p>}
                  {data.items.map((shop) => (
                    <Administration
                      key={`${shop.id}:${shop.version}`}
                      shop={shop}
                      zones={options}
                      reload={shops.reload}
                    />
                  ))}
                  <Pager page={page} setPage={setPage} data={data} />
                </>
              )}
            </Resource>
          )}
        </Resource>
      </Card>
    </>
  );
}
function Administration({ shop, zones, reload }) {
  const [zoneId, setZoneId] = useState(shop.zoneId || ""),
    [status, setStatus] = useState(shop.status),
    [reason, setReason] = useState(""),
    action = useAction();
  return (
    <section className="workspace-member">
      <h3>{shop.name}</h3>
      <Facts
        values={{
          "Shop ID": shop.id,
          Application: shop.vendorAppId,
          Address: shop.address,
          Status: shopStatus(shop.status),
          Zone: shop.zoneName,
          Timezone: shop.timezone,
          "Weekly hours configured": shop.scheduleConfigured ? "Yes" : "No",
        }}
      />
      <ErrorBanner error={action.error} />
      {action.error?.status === 409 && <Button secondary onClick={reload}>Discard changes and reload current state</Button>}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          action.run(async () => {
            await adminApi.shop(shop.id, {
              expectedVersion: shop.version,
              zoneId: zoneId || null,
              status,
              reason,
            });
            reload();
          });
        }}
      >
        <Select label="Assigned zone" value={zoneId} onChange={setZoneId}>
          <option value="">No zone</option>
          {zones
            .filter((zone) => zone.active || zone.id === shop.zoneId)
            .map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name}
                {zone.active ? "" : " (inactive)"}
              </option>
            ))}
        </Select>
        <Select label="Shop status" value={status} onChange={setStatus}>
          {(shop.status === "PENDING_ACTIVATION"
            ? ["PENDING_ACTIVATION", "ACTIVE"]
            : shop.status === "CLOSE" ? ["CLOSE", "SUSPENDED"]
            : ["ACTIVE", "SUSPENDED"]
          ).map((item) => (
            <option key={item} value={item}>{shopStatus(item)}</option>
          ))}
        </Select>
        <Field
          label="Change reason"
          value={reason}
          onChange={setReason}
          required
          maxLength={2000}
        />
        <Button type="submit" loading={action.busy}>
          Save shop administration
        </Button>
      </form>
    </section>
  );
}
function ZoneManagement({ reloadZones }) {
  const [page, setPage] = useState(0),
    [code, setCode] = useState(""),
    [name, setName] = useState(""),
    action = useAction();
  const zones = useResource(() => adminApi.zones(page), `zones:${page}`);
  function reload() {
    zones.reload();
    reloadZones();
  }
  return (
    <Card title="Service zones">
      <ErrorBanner error={action.error} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          action.run(async () => {
            await adminApi.createZone({ code, name });
            setCode("");
            setName("");
            reload();
          });
        }}
      >
        <div className="two-columns">
          <Field
            label="Zone code"
            value={code}
            onChange={setCode}
            pattern="[A-Z0-9_-]{2,32}"
            maxLength={32}
            required
          />
          <Field
            label="Zone name"
            value={name}
            onChange={setName}
            maxLength={128}
            required
          />
        </div>
        <Button type="submit" loading={action.busy}>
          Create zone
        </Button>
      </form>
      <Resource resource={zones}>
        {(data) => (
          <>
            {data.items.map((zone) => (
              <Zone
                key={`${zone.id}:${zone.version}`}
                zone={zone}
                reload={reload}
              />
            ))}
            <Pager page={page} setPage={setPage} data={data} />
          </>
        )}
      </Resource>
    </Card>
  );
}
function Zone({ zone, reload }) {
  const [name, setName] = useState(zone.name),
    [active, setActive] = useState(zone.active),
    action = useAction();
  return (
    <form
      className="workspace-member"
      onSubmit={(event) => {
        event.preventDefault();
        action.run(async () => {
          await adminApi.zone(zone.id, {
            expectedVersion: zone.version,
            name,
            active,
          });
          reload();
        });
      }}
    >
      <strong>{zone.code}</strong>
      <ErrorBanner error={action.error} />
      <Field
        label="Name"
        value={name}
        onChange={setName}
        required
        maxLength={128}
      />
      <label>
        <input
          type="checkbox"
          checked={active}
          onChange={(event) => setActive(event.target.checked)}
        />{" "}
        Active zone
      </label>
      <p>Zones with active or explicitly closed shops cannot be disabled.</p>
      <Button type="submit" loading={action.busy}>
        Update zone
      </Button>
    </form>
  );
}

