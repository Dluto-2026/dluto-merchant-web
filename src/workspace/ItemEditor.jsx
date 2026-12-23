import React, { useRef, useState } from "react";
import { requestKey } from "../api";
import { Button, Card, ErrorBanner, Field, Icon, Notice } from "../ui";
import { itemApi } from "./itemsApi";
import { ItemPager, Resource, Select, useResource } from "./shared";
import { useDraftNavigationGuard, allowNavigation } from "./navigation";
import CatalogContentEditor from "./CatalogContentEditor";
import { CatalogReview } from "./CatalogOperations";
import { CatalogRead } from "./CatalogSection";
import ItemPhotos from "./ItemPhotos";
import ItemSellingEditor from "./ItemSellingEditor";
import { draftHeading, pickStep } from "./pendingChanges";
import { orderTime } from "./vendorCommerce";

const fields = details => ({ name: details?.name ?? "", description: details?.description ?? "", categoryId: details?.categoryId ?? "" });
const payload = value => ({ name: value.name || null, description: value.description || null, categoryId: value.categoryId || null });

export default function ItemEditor({ storeId, itemId, configuration, initialStep, onBack, canOpenPublished, onCatalog }) {
  const result = useResource(() => itemApi.read(storeId, itemId), `item:${storeId}:${itemId}`);
  const integrityFailure = result.error?.status === 503 && /failed integrity validation/i.test(result.error.message);
  if (integrityFailure) return <>
    <Button secondary className="portal-panel-retry" onClick={onBack}>Back to pending changes</Button>
    <section className="portal-catalog-read-state" role="alert">
      <Icon name="info" size={22} />
      <div>
        <h3>Saved draft failed its integrity check</h3>
        <p>{canOpenPublished ? "You can still open the item currently applied in the catalog."
          : "You can check the catalog for the applied item or return to your drafts."}</p>
      </div>
      <Button secondary onClick={onCatalog}>{canOpenPublished ? "Open catalog item" : "View catalog"}</Button>
    </section>
  </>;

  return <>
    {result.error && <Button secondary className="portal-panel-retry" onClick={onBack}>Back to pending changes</Button>}
    <CatalogRead resource={result} name="the saved draft">{draft => <DraftForm key={`${draft.id}:${draft.version}`}
      initial={draft} initialStep={initialStep} storeId={storeId} configuration={configuration} onBack={onBack} onRefresh={result.reload}/>}</CatalogRead>
  </>;
}

function DraftForm({ initial, initialStep, storeId, configuration, onBack, onRefresh }) {
  const [step, setStep] = useState(pickStep(initialStep, configuration.availableSteps));
  const [draft, setDraft] = useState(initial), [value, setValue] = useState(() => fields(initial.details));
  const [error, setError] = useState(null), [busy, setBusy] = useState(false), [uncertain, setUncertain] = useState(false);
  const [saved, setSaved] = useState(false), pending = useRef(null), inFlight = useRef(false);
  const dirty = JSON.stringify(value) !== JSON.stringify(fields(draft?.details));
  const denied = [403, 404].includes(error?.status);
  const editable = configuration.canEdit && draft?.status === "DRAFT" && configuration.availableSteps.includes("details");
  useDraftNavigationGuard(step === "details" && !denied && (dirty || busy || uncertain), busy || uncertain);

  async function save(event) {
    event.preventDefault();
    if (inFlight.current || !editable || error?.status === 409) return;
    const body = { expectedVersion: draft.version, details: payload(value) };
    if (!pending.current || (!uncertain && JSON.stringify(pending.current.body) !== JSON.stringify(body)))
      pending.current = { key: requestKey(), body };
    const attempt = pending.current;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const accepted = await itemApi.save(storeId, draft.id, attempt.body, attempt.key);
      setDraft(accepted);
      setValue(fields(accepted.details));
      pending.current = null;
      setUncertain(false);
      setSaved(true);
    } catch (failure) {
      setError(failure);
      setUncertain(!failure.status || failure.status >= 500);
      if ([403, 404].includes(failure.status)) {
        setDraft(null);
        setValue(fields(null));
        pending.current = null;
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function reload() {
    if (!allowNavigation()) return;
    onRefresh();
  }

  function accepted(value) {
    setDraft(value); setValue(fields(value.details)); setError(null); setUncertain(false); setSaved(true);
  }
  function changeStep(value) {
    if (step === value || !allowNavigation()) return;
    // A confirmed discard restores the saved details when returning to that step.
    setValue(fields(draft.details)); setError(null); setUncertain(false); pending.current = null;
    setStep(value); setSaved(false);
  }
  if (denied) return <><ErrorBanner error={error}/><Button secondary onClick={onBack}>Back to pending changes</Button></>;
  const currentCategory = configuration.categories.find(category => category.id === value.categoryId);
  const heading = draftHeading(draft);
  return <>
    <header className="item-draft-head">
      <span className="item-draft-kind">{heading.kind}</span>
      <h2>{heading.title}</h2>
      <p>{heading.note}</p>
    </header>
    <div className="workspace-actions">
      <Button secondary onClick={onBack}>Back to pending changes</Button>
      <Button secondary disabled={busy} onClick={reload}>Refresh</Button>
    </div>
    <nav className="item-step-tabs" aria-label="Item onboarding steps">
      {[["details", "1. Details"], ["photos", "2. Photos"], ["selling", "3. Selling options"], ["catalog", "4. Product content"], ["review", "5. Review and finalize"]].map(([key, label]) =>
        <Button key={key} secondary={step !== key} disabled={!configuration.availableSteps.includes(key)}
          aria-current={step === key ? "step" : undefined} onClick={() => changeStep(key)}>{label}</Button>)}

    </nav>
    {step === "catalog" && <CatalogContentEditor key={`catalog:${draft.version}`} storeId={storeId} draft={draft} configuration={configuration} editable={editable} onAccepted={accepted}/>}
    {step === "review" && <CatalogReview storeId={storeId} draft={draft} configuration={configuration} onRefresh={onRefresh} onStep={changeStep}/>}
    {step === "photos" && <ItemPhotos key={`photos:${draft.version}`} storeId={storeId} draft={draft}
      configuration={configuration} editable={editable} onAccepted={accepted}/>}
    {step === "selling" && <ItemSellingEditor key={`selling:${draft.version}`} storeId={storeId} draft={draft}
      configuration={configuration} editable={editable} onAccepted={accepted}/>}
    {step === "details" && <>
    <ErrorBanner error={error}/>
    {error?.status === 409 && <Notice>Your edits are kept here. Reload the saved draft and access before saving again.</Notice>}
    {uncertain && <Notice>The save result is not confirmed. Retry the same save before editing further, or reload to see what was saved.</Notice>}
    {saved && <p role="status" className="item-success">Draft saved. This item is not published.</p>}
    <Card title="Item details" description="You can save incomplete details and return later.">
      {!configuration.categories.length && <Notice>Categories are being configured. You can save a name and description now.</Notice>}
      <form onSubmit={save}>
        <fieldset disabled={!editable || busy || uncertain}>
          <Field label="Item name" value={value.name} maxLength={256}
            onChange={name => { setSaved(false); setValue(previous => ({ ...previous, name })); }}/>
          <label className="field"><span>Description</span>
            <textarea rows={5} maxLength={4000} value={value.description}
              onChange={event => { const description = event.target.value; setSaved(false); setValue(previous => ({ ...previous, description })); }}/>
            <small>{value.description.length}/4000 characters</small>
          </label>
          <Select label="Category" value={value.categoryId}
            onChange={categoryId => { setSaved(false); setValue(previous => ({ ...previous, categoryId })); }}>
            <option value="">Choose later</option>
            {value.categoryId && !currentCategory && <option value={value.categoryId}>Previously selected category (unavailable)</option>}
            {configuration.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>
        </fieldset>
        {editable && <div className="workspace-actions"><Button type="submit" loading={busy}
          disabled={error?.status === 409 || (!dirty && !uncertain)}>{uncertain ? "Retry save" : "Save draft"}</Button>
          <span className="item-muted">{dirty ? "Unsaved changes" : "All changes saved"}</span></div>}
        {!editable && <p>This draft is read-only. Refresh access to check its current permissions.</p>}
      </form>
    </Card>
    </>}
    <DraftHistory key={`${storeId}:${draft.id}:${draft.version}`} storeId={storeId} itemId={draft.id}/>
  </>;
}

function DraftHistory({ storeId, itemId }) {
  const [open, setOpen] = useState(false);
  return <Card title="Activity on this draft"><Button secondary onClick={() => setOpen(value => !value)}>
    {open ? "Hide activity" : "Show activity"}</Button>
    {open && <HistoryRows storeId={storeId} itemId={itemId}/>}</Card>;
}

function HistoryRows({ storeId, itemId }) {
  const [page, setPage] = useState(0);
  const result = useResource(() => itemApi.history(storeId, itemId, page), `item-history:${storeId}:${itemId}:${page}`);
  return <Resource resource={result}>{data => <>
    <ul className="item-history">{data.items.map(entry => <li key={entry.id}>
      <strong>{historyLabel(entry.operation)}</strong>
      <span>{orderTime(entry.createdAt) ?? entry.createdAt}</span>
    </li>)}</ul><ItemPager page={page} setPage={setPage} data={data}/>
  </>}</Resource>;
}

function historyLabel(operation) {
  return ({ CREATE: "Draft created", SAVE_DETAILS: "Details saved", VARIANT_ADDED: "Selling option added",
    VARIANT_CHANGED: "Selling option updated", VARIANT_REMOVED: "Selling option removed",
    SAVE_SELLING_SETUP: "Availability saved", SAVE_CATALOG_CONTENT: "Product content saved", FINALIZE: "Published", APPLY_AMENDMENT: "Changes published", PHOTO_ADDED: "Photo uploaded", PHOTO_ORDER: "Photo order or cover saved",
    PHOTO_REMOVED: "Photo removed", PHOTO_RETRY: "Photo check requested", PHOTO_CLAIM: "Photo processing started",
    PHOTO_RESULT: "Photo processing updated" })[operation] || "Draft updated";
}
