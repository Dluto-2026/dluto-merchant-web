import React, { useRef, useState } from "react";
import { Button, Card, ErrorBanner, Field } from "../ui";
import { requestKey } from "../api";
import { shopApi } from "./api";
import { Pager, Resource, Select, useResource, useAction } from "./shared";
import { roleLabel } from "./VendorNavigation";
import { orderTime } from "./vendorCommerce";

const statusLabels = {
  ACTIVE: "Active", SUSPENDED: "Suspended", REMOVED: "Removed", PENDING: "Pending",
  ACCEPTED: "Accepted", CANCELLED: "Cancelled", DECLINED: "Declined", EXPIRED: "Expired",
};
const phoneLabel = phone => phone ? `+91 ${phone}` : "Phone unavailable";
export default function TeamPage({ shopId }) {
  const [page, setPage] = useState(0),
    [invitePage, setInvitePage] = useState(0),
    [phone, setPhone] = useState("");
  const members = useResource(
    () => shopApi.members(shopId, page),
    `members:${shopId}:${page}`,
  );
  const invitations = useResource(
    () => shopApi.invites(shopId, invitePage),
    `invites:${shopId}:${invitePage}`,
  );
  const action = useAction(),
    pending = useRef(null);
  function reload() {
    members.reload();
    invitations.reload();
  }
  async function invite() {
    if (pending.current?.phone !== phone)
      pending.current = { phone, key: requestKey() };
    await shopApi.invite(shopId, phone, pending.current.key);
    pending.current = null;
    setPhone("");
    reload();
  }
  return (
    <>
      <div className="portal-panel-grid">
      <Card title="Invite a manager" description="Ask the manager to sign in and accept from My invitations.">
        <p className="portal-copy">Share the invitation with the manager directly.</p>
        <ErrorBanner error={action.error} />
        <form className="portal-controls"
          onSubmit={(event) => {
            event.preventDefault();
            if (/^[6-9][0-9]{9}$/.test(phone)) action.run(invite);
          }}
        >
          <Field
            label="Manager’s mobile number"
            value={phone}
            onChange={setPhone}
            inputMode="tel"
            type="tel"
            autoComplete="off"
            pattern="[6-9][0-9]{9}"
            maxLength={10}
            hint="The 10-digit number they use to sign in."
            required
          />
          <Button type="submit" loading={action.busy} disabled={!/^[6-9][0-9]{9}$/.test(phone)}>
            Invite manager
          </Button>
        </form>
      </Card>
      <Card title="Members">
        <Resource resource={members}>
          {(data) => (
            <>
              {!data.items.length && <p>No members on this page.</p>}
              {data.items.map((member) => (
                <Member
                  key={`${member.id}:${member.version}`}
                  shopId={shopId}
                  member={member}
                  reload={reload}
                />
              ))}
              {(page > 0 || !data.paginationComplete) && <Pager page={page} setPage={setPage} data={data} />}
            </>
          )}
        </Resource>
      </Card>
      </div>
      <Card title="Invitation history">
        <Resource resource={invitations}>
          {(data) => (
            <>
              {data.items.length === 0 && <p>No invitations yet.</p>}
              {data.items.map((item) => (
                <div className="portal-activity-row portal-team-row" key={item.id}>
                  <div><strong>{phoneLabel(item.phoneNumber)}</strong>
                    <p>{statusLabels[item.status] ?? item.status} · Expires {orderTime(item.expiresAt)}</p></div>
                  {item.status === "PENDING" && (
                    <Button
                      secondary
                      disabled={action.busy}
                      onClick={() =>
                        action.run(async () => {
                          await shopApi.cancel(shopId, item.id);
                          reload();
                        })
                      }
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
              {(invitePage > 0 || !data.paginationComplete) && <Pager page={invitePage} setPage={setInvitePage} data={data} />}
            </>
          )}
        </Resource>
      </Card>
    </>
  );
}
function Member({ shopId, member, reload }) {
  const [status, setStatus] = useState(member.status),
    [reason, setReason] = useState(""),
    action = useAction();
  return (
    <div className="portal-team-row">
      <div className="portal-activity-row">
        <div><strong>{phoneLabel(member.phoneNumber)}</strong><p>{roleLabel(member.role)}</p></div>
        <span className={`portal-chip portal-chip-${member.status === "ACTIVE" ? "green" : "neutral"}`}>
          {statusLabels[member.status] ?? member.status}
        </span>
      </div>
      {member.changeReason && <p className="portal-copy">{member.changeReason}</p>}
      {member.role === "MANAGER" && member.status !== "REMOVED" && (
        <details className="portal-technical"><summary>Change access</summary>
        <ErrorBanner error={action.error} />
        <form className="portal-controls"
          onSubmit={(event) => {
            event.preventDefault();
            if (status === member.status || !reason.trim()) return;
            action.run(async () => {
              await shopApi.member(shopId, member.id, {
                expectedVersion: member.version,
                status,
                reason: reason.trim(),
              });
              reload();
            });
          }}
        >
          <Select label="Access" value={status} onChange={setStatus}>
            {["ACTIVE", "SUSPENDED", "REMOVED"].map((item) => (
              <option key={item} value={item}>{statusLabels[item]}</option>
            ))}
          </Select>
          <Field
            label="Why are you changing this?"
            value={reason}
            onChange={setReason}
            maxLength={2000}
            required
          />
          <Button type="submit" loading={action.busy} disabled={status === member.status || !reason.trim()}>
            Save change
          </Button>
        </form>
        </details>
      )}
      {member.status === "REMOVED" && (
        <p>A fresh owner invitation must be accepted to restore access.</p>
      )}
    </div>
  );
}
