import React, { useEffect, useRef, useState } from "react";
import { requestKey, session } from "../api";
import { Button, Card, ErrorBanner, Field, Icon } from "../ui";
import { itemApi } from "./itemsApi";
import { ItemPager, Resource, Select, useResource } from "./shared";
import ItemEditor from "./ItemEditor";
import CatalogOperations from "./CatalogOperations";
import { allowNavigation } from "./navigation";
import { PortalTitle } from "./VendorNavigation";
import { CatalogEmpty, CatalogRead } from "./CatalogSection";
import { PendingChanges, PastChanges } from "./PendingChangesList";
import { splitDrafts } from "./pendingChanges";
import { takeItemsTab } from "./homeView";
import CatalogInspector from "./CatalogInspector";
import { AddItemButton, AddItemError, useStartItem } from "./AddItemButton";

export default function ItemsPage({ storeId, itemId, itemStep, navigate, context }) {
  const [mode, setMode] = useState(() => takeItemsTab(sessionStorage));
  const [publishedItem, setPublishedItem] = useState(null);
  const [draftReference, setDraftReference] = useState(null);
  const [accessError, setAccessError] = useState(null);
  useEffect(() => {
    const denied = event => {
      if (event.detail.storeId === storeId) setAccessError(event.detail.error);
    };
    window.addEventListener("merchant-items-denied", denied);
    return () => window.removeEventListener("merchant-items-denied", denied);
  }, [storeId]);
  function backToDrafts() {
    if (navigate("items", storeId) === false) return;
    setPublishedItem(null);
    setMode("drafts");
  }
  function openDraft(id, resultItemId, step) {
    if (navigate("items", storeId, id, step) !== false) setDraftReference({ id: String(id), resultItemId });
  }
  function openPublished(id = null) {
    if (itemId && navigate("items", storeId) === false) return;
    setPublishedItem(id);
    setMode("catalog");
  }
  function changeView(tab) {
    if (!allowNavigation()) return;
    setPublishedItem(null);
    setMode(tab);
  }
  const draftResultId = draftReference?.id === String(itemId) ? draftReference.resultItemId : null;
  if (accessError) return <><ErrorBanner error={accessError}/>
    <Button secondary onClick={() => navigate("shops")}>Back to my shops</Button></>;
  return <>
    <PortalTitle name={itemId ? "Item draft" : "Items & stock"}
      description={itemId ? undefined : "See and change your items, prices and stock."} />
    {context.error?.status === 503 ? <Card title="Item setup is unavailable">
      <p>Item onboarding is not available right now. Your shop and saved drafts have not changed.</p>
      <Button secondary onClick={context.reload}>Check again</Button>
    </Card> : <Resource resource={context} name="catalog settings">{configuration => <>
      {!configuration.canEdit && <p role="status">Item drafts are read-only while this store is suspended.</p>}
      {!itemId && <div className="portal-segments portal-catalog-tabs" role="group" aria-label="Catalog views">
        {Object.entries({ catalog:"My items", stock:"Stock", drafts:"Pending changes", customer:"As customers see it" })
          .map(([tab, label]) => <button key={tab} type="button" aria-pressed={mode === tab} onClick={() => changeView(tab)}>{label}</button>)}
      </div>}
      {itemId ? <ItemEditor key={`${storeId}:${itemId}`} storeId={storeId} itemId={itemId}
        configuration={configuration} initialStep={itemStep} onBack={backToDrafts}
        canOpenPublished={Boolean(draftResultId)} onCatalog={() => openPublished(draftResultId)}/>
        : mode === "drafts"
          ? <ItemsList key={storeId} storeId={storeId} configuration={configuration}
              onOpen={openDraft} onPublished={openPublished} />
          : <CatalogOperations key={`${storeId}:${mode}`} storeId={storeId} mode={mode} configuration={configuration}
              onSeeChanges={() => changeView("drafts")}
              initialItemId={publishedItem} onDraft={(id, step) => navigate("items", storeId, id, step)} />}
    </>}</Resource>}
    {new URLSearchParams(window.location.search).has("inspect") && <details className="portal-technical portal-catalog-inspector">
      <summary>Catalog API inspector</summary>
      <CatalogInspector key={storeId} storeId={storeId}/>
    </details>}
  </>;
}

function ItemsList({ storeId, configuration, onOpen, onPublished }) {
  const [pastPage, setPastPage] = useState(0);
  const add = useStartItem(storeId, onOpen);
  const pendingResult = useResource(() => itemApi.list(storeId, { page: 0, status: "DRAFT", q: "" }),
    `item-pending:${storeId}`);
  const pastResult = useResource(() => itemApi.list(storeId, { page: pastPage, status: "FINALIZED", q: "" }),
    `item-past:${storeId}:${pastPage}`);
  const refresh = () => { pendingResult.reload(); pastResult.reload(); };
  return <>
    <div className="portal-list-tools portal-section-header">
      <div><h2>Pending changes</h2><p>New dishes and edits that are not published yet.</p></div>
      <div className="portal-inline-actions">
        {!pendingResult.error && <Button secondary disabled={add.creating} onClick={refresh}>Refresh</Button>}
        {configuration.canEdit && <AddItemButton action={add} />}
      </div>
    </div>
    <AddItemError action={add} />
    <CatalogRead resource={pendingResult} name="pending changes">{data =>
      <PendingChanges storeId={storeId} drafts={splitDrafts(data.items).pending} canPublish={configuration.canPublish}
        onOpen={id => onOpen(id)} onPublish={id => onOpen(id, undefined, "review")} />}
    </CatalogRead>
    <CatalogRead resource={pastResult} name="past changes">{data => <>
      <PastChanges drafts={splitDrafts(data.items).past} onPublished={onPublished} />
      {(pastPage > 0 || pastPage + 1 < data.totalPages) && <ItemPager page={pastPage} setPage={setPastPage} data={data}/>}
    </>}</CatalogRead>
  </>;
}

