import React, { useId, useState } from "react";
import { Button, Card, ErrorBanner, Icon } from "../ui";
import { shopApi } from "./api";
import ShopHome from "./ShopHome";
import { greeting } from "./homeView";
import { Facts, Resource, useResource, useAction, shopStatus } from "./shared";
import HoursEditor from "./HoursEditor";
import { hoursErrors, normalizeWeek, weekdayAt } from "./operatingHours";
import TeamPage from "./TeamPage";
import { PortalTitle, roleLabel } from "./VendorNavigation";
export default function ShopPage({ shop, view, reload, onPortal, hoursSaved, onHoursSaved }) {
  if (view === "team") return <>
    <PortalTitle name="Team" description="Invite managers and manage their access to this shop." />
    {shop.capabilities.includes("MANAGE_TEAM") ? <TeamPage shopId={shop.id} /> : <p>Shop owners can manage the team.</p>}
  </>;
  if (view === "bank") return <>
    <PortalTitle name="Bank account" description="The account your earnings are paid into." />
    {shop.capabilities.includes("READ_FINANCIAL_PROFILE") ? <BankSetup shopId={shop.id} /> : <p>Shop owners can view bank setup.</p>}
  </>;
  return <>
    <PortalTitle name={greeting()} description={shop.name}>
      <Button secondary onClick={reload}>Refresh</Button>
    </PortalTitle>
    <ShopHome shop={shop} onPortal={onPortal} onReopen={async () => { await reopenShop(shop); reload(); }} />
    <React.Fragment key={`${shop.id}:${shop.version}`}>
      <Operations shop={shop} reload={reload} hoursSaved={hoursSaved} onHoursSaved={onHoursSaved} />
      <Closure shop={shop} reload={reload} />
    </React.Fragment>
    <Card title="Shop details">
      <Facts values={{ Address: shop.address, "Your role": roleLabel(shop.role),
        ...(shop.zoneName ? { Zone: shop.zoneName } : {}), ...(shop.contactPhone ? { "Contact number": shop.contactPhone } : {}) }} />
    </Card>
    <details className="portal-technical"><summary>Shop references</summary>
      <Facts values={{ "Shop ID": shop.id, Application: shop.vendorAppId, Timezone: shop.timezone }} />
    </details>
  </>;
}
function Operations({ shop, reload, hoursSaved, onHoursSaved }) {
  // Saved times can carry seconds (a shop open all day is stored to 23:59:59); the editor works in hours and minutes.
  const saved = normalizeWeek(shop.operatingHours);
  const [hours, setHours] = useState(saved);
  const [attempted, setAttempted] = useState(false);
  const action = useAction();
  const editable = shop.capabilities.includes("EDIT_OPERATIONS");
  const dirty = JSON.stringify(hours) !== JSON.stringify(saved);
  const errors = attempted ? hoursErrors(hours) : {};
  const today = weekdayAt(shop.timezone);

  function save(event) {
    event.preventDefault();
    setAttempted(true);
    const validation = hoursErrors(hours);
    if (Object.keys(validation).length) {
      const day = Object.keys(validation).find(key => key !== "week");
      const row = day && event.currentTarget.querySelector(`[data-hours-day="${day}"]`);
      if (row) {
        row.open = true;
        row.querySelector("summary").focus();
      }
      return;
    }
    action.run(async () => {
      await shopApi.operations(shop.id, { expectedVersion: shop.version, operatingHours: normalizeWeek(hours) });
      onHoursSaved();
      reload();
    });
  }

  return <Card title="Operating hours" className="portal-hours-card"
    description={editable ? "Select a day to edit its hours." : "You can view this shop’s weekly schedule."}
    action={shop.timezone && <span className="portal-hours-timezone"><Icon name="clock" size={17} />
      {shop.timezone === "Asia/Kolkata" ? "India Standard Time" : shop.timezone}</span>}>
    {!shop.scheduleConfigured && <p className="portal-hours-note">Set opening hours for at least one day to show when your shop is available.</p>}
    <ErrorBanner error={action.error} />
    {action.error?.status === 409 && <Button secondary onClick={reload}>Reload saved hours</Button>}
    <form noValidate onSubmit={save}>
      <fieldset disabled={action.busy}>
        <HoursEditor value={hours} onChange={setHours} today={today} editable={editable} errors={errors} />
        {editable && <div className="portal-hours-footer">
          <div>
            {Object.keys(errors).length > 0
              ? <p className="portal-hours-problem" role="alert">{errors.week ?? "Check the highlighted time slots before saving."}</p>
              : <p role="status">{dirty ? "Unsaved changes" : hoursSaved ? "Operating hours saved." : ""}</p>}
          </div>
          <Button type="submit" loading={action.busy} disabled={!dirty}>Save hours</Button>
        </div>}
      </fieldset>
    </form>
  </Card>;
}
const SHOP_REASON_MAX_LENGTH = 2000;

function Closure({ shop, reload }) {
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const reasonId = useId();
  const action = useAction();
  const closing = shop.capabilities.includes("CLOSE_SHOP");
  if (!closing && !shop.capabilities.includes("REOPEN_SHOP")) return null;
  if (!closing) return <ReopenShop shop={shop} reload={reload} />;
  const title = "Close shop";
  const missingReason = "Enter a reason for closing the shop.";

  function submit(event) {
    event.preventDefault();
    const trimmedReason = reason.trim();
    if (!trimmedReason || trimmedReason.length > SHOP_REASON_MAX_LENGTH) {
      setReasonError(trimmedReason ? "Keep the reason to 2,000 characters or fewer." : missingReason);
      event.currentTarget.elements.reason.focus();
      return;
    }
    setReasonError("");
    action.run(async () => {
      const body = { expectedVersion: shop.version, reason: trimmedReason };
      try {
        await shopApi.close(shop.id, body);
      } catch (error) {
        const fieldErrors = error.details?.fieldErrors;
        const reasonMessage = Array.isArray(fieldErrors) && fieldErrors.find(field => field.field === "reason")?.message;
        if (!reasonMessage) throw error;
        setReasonError(reasonMessage);
        return;
      }
      reload();
    });
  }

  return (
    <Card title={title} description="The shop will stay closed until an owner or manager reopens it.">
      <ErrorBanner error={action.error} onReload={reload} />
      <form noValidate onSubmit={submit}>
        <label className="field portal-closure-reason" htmlFor={reasonId}>
          <span>Reason <b aria-hidden="true">*</b></span>
          <textarea id={reasonId} name="reason" rows={2} required maxLength={SHOP_REASON_MAX_LENGTH}
            value={reason} disabled={action.busy}
            aria-invalid={reasonError ? true : undefined}
            aria-describedby={reasonError ? `${reasonId}-error` : `${reasonId}-hint`}
            onChange={event => {
              setReason(event.target.value);
              setReasonError("");
            }} />
          {reasonError
            ? <small id={`${reasonId}-error`} role="alert">{reasonError}</small>
            : <small id={`${reasonId}-hint`}>For example, closing early for maintenance.</small>}
        </label>
        <Button type="submit" className="portal-danger" loading={action.busy}>{title}</Button>
      </form>
    </Card>
  );
}

function BankSetup({ shopId }) {
  const result = useResource(() => shopApi.financial(shopId), `financial:${shopId}`);
  return (
    <Card title="Payout account" description="Account details are visible to the shop owner.">
      <Resource resource={result}>
        {bank => <>
          <div className="portal-activity-row">
            <div>
              <strong>{bank.accountLastFour ? `Account ending in ${bank.accountLastFour}` : "No bank account on file"}</strong>
            </div>
            {bank.reviewStatus && <span className="portal-chip portal-chip-neutral">
              {bank.reviewStatus.toLowerCase().replaceAll("_", " ")}
            </span>}
          </div>
          {(bank.ifscCode || bank.accountType) && <Facts values={{
            ...(bank.ifscCode ? { IFSC: bank.ifscCode } : {}),
            ...(bank.accountType ? { "Account type": bank.accountType.toLowerCase() } : {}),
          }} />}
        </>}
      </Resource>
    </Card>
  );
}

export function reopenShop(shop) {
  return shopApi.reopen(shop.id, { expectedVersion: shop.version });
}

function ReopenShop({ shop, reload }) {
  const action = useAction();
  return <Card title="Reopen shop" description="The shop will return to its normal opening hours.">
    <ErrorBanner error={action.error} onReload={reload} />
    <Button loading={action.busy} onClick={() => action.run(async () => { await reopenShop(shop); reload(); })}>Reopen shop</Button>
  </Card>;
}

