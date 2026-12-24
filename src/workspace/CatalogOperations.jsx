import { money } from "./vendorCommerce";
import { customerItemView } from "./customerItemView";
import React, { useEffect, useRef, useState } from 'react';
import { Button, Card, Check, Field, Icon, Notice } from '../ui';
import { Facts, DataFields, ItemPager, Resource, Select, useResource } from './shared';
import { catalogApi } from './catalogApi';
import { useCatalogCommand } from './catalogCommand';
import CatalogCommandStatus from './CatalogCommandStatus';
import ApprovedGallery from "./ApprovedGallery";
import { CatalogStockSummary, ItemStock, StockBadge } from "./ItemStock.jsx";
import { availableStock, stockHealth, stockQuantity } from "./stockBalance.js";
import { CatalogEmpty, CatalogRead } from "./CatalogSection";
import { rupeeInputToPaise } from "./catalogNumbers";
import { ChoiceCards, Choices, WholeField } from './CatalogContentEditor';
import { displayQuantity, reasonFor, stockOperations, toBaseQuantity } from './stockInput';
import { useItemAction } from './itemAction';
import { ErrorBanner } from '../ui';
import { kolkataNowForPicker, pickerToApi } from './pauseUntil';
import { ItemEventTimeline, StockTimeline } from './ItemHistory';
import { itemApi } from './itemsApi';
import { PendingBanner, usePendingCount } from './PendingChangesList';
import { pickOpenEdit } from './pendingChanges';
import { AddItemButton, AddItemError, useStartItem } from './AddItemButton';
import { applyView, groupByStatus, itemStatus, neediestPool, stockMeter, viewCounts } from './itemsView';
import { archiveWarning, itemStateLabel, itemToggle, readinessText, selectionRule } from './itemPageText';
export { CatalogReview } from './ItemReview';

export default function CatalogOperations({ storeId, mode, configuration, onDraft, initialItemId, onSeeChanges }) {
  if (mode === 'customer') return <CustomerPreview storeId={storeId} configuration={configuration}/>;
  if (mode === 'catalog') return <CatalogMode storeId={storeId} configuration={configuration} onDraft={onDraft} initialItemId={initialItemId} onSeeChanges={onSeeChanges} />;
  return <OperationalList storeId={storeId} mode={mode} configuration={configuration} onDraft={onDraft} initialItemId={initialItemId} onSeeChanges={onSeeChanges} />;
}
// Loads every page of the catalog so search, filters and sorting work across all items, not one page.
async function loadAllItems(storeId) {
  const first = await catalogApi.list(storeId, 0);
  const pages = Math.min(first.totalPages ?? 1, 25);
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => catalogApi.list(storeId, index + 1)));
  return { items: [first, ...rest].flatMap(page => page.items), truncated: (first.totalPages ?? 1) > pages };
}
const filterTone = { on: 'green', off: 'grey', attention: 'amber' };
const itemFilters = [["all", "All"], ["on", "On sale"], ["off", "Turned off"], ["attention", "Low or out of stock"]];

function ItemStockLine({ entry }) {
  const pools = entry.inventory?.pools ?? [];
  if (!pools.length) return <p className="portal-stock-context">Stock not tracked</p>;
  const meter = stockMeter(entry);
  return <div className="portal-stock-line">
    {pools.slice(0, 2).map(pool => {
      const health = stockHealth(pool);
      return <span key={pool.id} className={`portal-stock-figure portal-stock-${health.tone}`}>
        <strong>{stockQuantity(availableStock(pool), pool.baseUnit)}</strong> left{pools.length > 1 ? ` · ${pool.name}` : ""}
      </span>;
    })}
    {pools.length > 2 && <span className="portal-stock-context">+{pools.length - 2} more</span>}
    {meter !== null && <span className="portal-meter" role="img" aria-label={`Stock level ${meter} percent`}><b style={{ width: `${meter}%` }}/></span>}
  </div>;
}

function ItemRow({ entry, canEdit, onManage, onAddStock, showStatus }) {
  const status = itemStatus(entry);
  const pool = neediestPool(entry);
  const urgent = status.tone === "red" || status.tone === "amber";
  return <li className={`portal-record portal-item tone-${status.tone}`}>
    <div className="portal-item-body">
      <div className="portal-item-head">
        <h3>{entry.name}</h3>
        {showStatus && <span className={`portal-status portal-status-${status.tone}`}><i aria-hidden="true"/>{status.label}</span>}
      </div>
      <ItemStockLine entry={entry} />
    </div>
    <div className="portal-item-actions">
      {canEdit && pool && <Button secondary={!urgent} className={urgent ? "portal-item-add" : "portal-item-add portal-item-add-quiet"}
        onClick={() => onAddStock(pool.id)} aria-label={`Add stock for ${entry.name}`}>+ Add stock</Button>}
      <Button secondary className="portal-item-manage" onClick={() => onManage(entry.id)} aria-label={`Manage ${entry.name}`}>Manage</Button>
    </div>
  </li>;
}

function CatalogMode({ storeId, configuration, onDraft, initialItemId, onSeeChanges }) {
  const [selected, setSelected] = useState(initialItemId);
  const [pool, setPool] = useState(null);
  const [search, setSearch] = useState(""), [filter, setFilter] = useState("all"), [sort, setSort] = useState("attention");
  const result = useResource(() => loadAllItems(storeId), `${storeId}:catalog:all`, { keepDataOnReload: true });
  const pending = usePendingCount(storeId);
  const add = useStartItem(storeId, id => onDraft(id));
  if (pool) return <>
    <Button secondary className="portal-panel-retry" onClick={() => { setPool(null); if (!selected) result.reload(); }}>
      <Icon name="back" size={17} /> {selected ? "Back to item" : "Back to my items"}</Button>
    <StockDetail storeId={storeId} id={pool} configuration={configuration} />
  </>;
  if (selected) return <>
    <Button secondary className="portal-panel-retry" onClick={() => { setSelected(null); result.reload(); }}>
      <Icon name="back" size={17} /> Back to catalog
    </Button>
    <PublishedItem storeId={storeId} id={selected} onDraft={onDraft} onStock={setPool} />
  </>;
  const reset = () => { setSearch(""); setFilter("all"); setSort("attention"); };
  return <>
    <CatalogRead resource={result} name="the catalog">{data => {
      const counts = viewCounts(data.items);
      const shown = applyView(data.items, { search, filter, sort });
      const grouped = sort === "attention";
      const showStockNote = counts.attention > 0 && filter !== "attention";
      const showUpdates = pending > 0 || showStockNote;
      const row = entry => <ItemRow key={entry.id} entry={entry} canEdit={configuration.canEdit} onManage={setSelected} onAddStock={setPool} showStatus={!grouped} />;
      return <>
        {showUpdates && <section className="portal-block" aria-labelledby="items-updates">
          <h2 id="items-updates" className="portal-block-title">Updates</h2>
          <ul className="portal-updates">
            {pending > 0 && <li className="portal-update portal-update-amber">
              <span><strong>{pending === 1 ? "1 change waiting" : `${pending} changes waiting`}</strong> New items and edits that are not published yet.</span>
              {onSeeChanges && <Button secondary onClick={onSeeChanges}>See changes</Button>}
            </li>}
            {showStockNote && <li className="portal-update portal-update-red">
              <span><strong>{counts.attention} {counts.attention === 1 ? "item needs" : "items need"} stock.</strong> Customers can't order items that are out of stock.</span>
              <Button secondary onClick={() => { setFilter("attention"); setSearch(""); }}>Show them</Button>
            </li>}
          </ul>
        </section>}

        <section className="portal-block" aria-labelledby="items-manage">
          <div className="portal-block-head">
            <div><h2 id="items-manage" className="portal-block-title">Manage your items</h2>
              <p>Add new items, or find the one you want to change.</p></div>
            <div className="portal-inline-actions">
              <Button secondary loading={result.refreshing} onClick={result.reload}>Refresh</Button>
              {configuration.canEdit && <AddItemButton action={add} />}
            </div>
          </div>
          <AddItemError action={add} />
          {data.items.length > 0 && <div className="portal-item-tools">
            <label className="field portal-item-search"><span>Search items</span>
              <input type="search" value={search} placeholder="Type an item name" onChange={event => setSearch(event.target.value)} />
            </label>
            <Select label="Sort by" value={sort} onChange={setSort}>
              <option value="attention">Needs attention first</option>
              <option value="default">Shop order</option>
              <option value="name">Name A to Z</option>
              <option value="stock-low">Stock: lowest first</option>
              <option value="stock-high">Stock: highest first</option>
            </Select>
            <div className="portal-segments portal-item-filters" role="group" aria-label="Show items">
              {itemFilters.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {id !== "all" && <i className={`portal-dot portal-dot-${filterTone[id]}`} aria-hidden="true"/>}{label} <span className="portal-count">{counts[id]}</span>
              </button>)}
            </div>
            <p className="portal-item-count" role="status">Showing {shown.length} of {data.items.length} items</p>
          </div>}
        </section>

        {data.truncated && <Notice>Only the first 500 items are shown. Use search to find the rest.</Notice>}
        {!data.items.length && <CatalogEmpty icon="image" title="No items yet">
          {configuration.canEdit ? "Press Add item to make your first one." : "Finalize an item draft to add it to the catalog."}
        </CatalogEmpty>}
        {data.items.length > 0 && !shown.length && <CatalogEmpty icon="image" title="No items match">
          Try a different word, or <button type="button" className="text-button" onClick={reset}>show all items</button>.
        </CatalogEmpty>}
        {grouped ? groupByStatus(shown).map(group => <section key={group.tone} className="portal-block" aria-labelledby={`items-${group.tone}`}>
          <div className="portal-group-head">
            <h2 id={`items-${group.tone}`}><span className={`portal-dot portal-dot-${group.tone}`} aria-hidden="true"/>{group.title}
              <span className="portal-count">{group.items.length}</span></h2>
            <p>{group.note}</p>
          </div>
          <ul className="portal-records">{group.items.map(row)}</ul>
        </section>)
          : shown.length > 0 && <section className="portal-block" aria-labelledby="items-all">
            <div className="portal-group-head"><h2 id="items-all">Items <span className="portal-count">{shown.length}</span></h2></div>
            <ul className="portal-records">{shown.map(row)}</ul>
          </section>}
      </>;
    }}</CatalogRead>
  </>;
}

function OperationalList({ storeId, mode, configuration, onDraft, initialItemId, onSeeChanges }) {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(mode === "catalog" ? initialItemId : null);
  const [pool, setPool] = useState(null);
  const [stockSort, setStockSort] = useState("attention");
  const stock = mode === "stock";
  const result = useResource(() => stock
    ? catalogApi.stocks(storeId, page, stockSort === "attention")
    : catalogApi.list(storeId, page), `${storeId}:${mode}:${page}:${stockSort}`, { keepDataOnReload: true });
  if (pool) return <>
    <Button secondary className="portal-panel-retry" onClick={() => setPool(null)}><Icon name="back" size={17} /> Back to item</Button>
    <StockDetail storeId={storeId} id={pool} configuration={configuration} />
  </>;
  if (selected) return <>
    <Button secondary className="portal-panel-retry" onClick={() => { setSelected(null); result.reload(); }}>
      <Icon name="back" size={17} /> {stock ? "Back to inventory" : "Back to catalog"}
    </Button>
    {stock ? <StockDetail storeId={storeId} id={selected} configuration={configuration} />
      : <PublishedItem storeId={storeId} id={selected} onDraft={onDraft} onStock={setPool} />}
  </>;
  return <>
    {!stock && onSeeChanges && <PendingBanner storeId={storeId} onSee={onSeeChanges} />}
    <div className="portal-list-tools portal-section-header">
      <div><h2>{stock ? "Stock pools" : "Your items"}</h2>
        <p>{stock ? "See what’s available to sell, what’s reserved, and what needs replenishing."
          : "Tap an item to change its price, photos or availability."}</p>
      </div>
      <div className="portal-inline-actions portal-stock-actions">
        {stock && <Select label="Sort inventory" value={stockSort} onChange={value => { setStockSort(value); setPage(0); }}>
          <option value="attention">Needs attention first</option><option value="default">Default order</option>
        </Select>}
        {!result.error && <Button secondary loading={result.refreshing} onClick={result.reload}>{stock ? "Refresh inventory" : "Refresh catalog"}</Button>}
      </div>
    </div>
    <CatalogRead resource={result} name={stock ? "inventory" : "the catalog"}>{data => <>
      {!data.items.length && <CatalogEmpty icon={stock ? "document" : "image"} title={stock ? "No inventory pools yet" : "No finalized items yet"}>
        {stock ? "Stock tracked by your items will appear here." : "Finalize an item draft to add it to the catalog."}
      </CatalogEmpty>}
      <ul className="portal-records">
        {data.items.map(entry => <li key={entry.id} className="portal-record">
          <div>
            <h3>{entry.name}</h3>
            {stock ? <p><strong>{stockQuantity(availableStock(entry), entry.baseUnit)} available</strong>
              {entry.reserved > 0 && ` · ${stockQuantity(entry.reserved, entry.baseUnit)} reserved`}</p> : <>
              {entry.description && <p>{entry.description}</p>}
              <CatalogStockSummary inventory={entry.inventory} />
            </>}
          </div>
          {stock ? <StockBadge pool={entry} /> : <span className={`portal-chip portal-chip-${entry.status === "ENABLED" ? "green" : "neutral"}`}>
            {itemStateLabel(entry.status)}
          </span>}
          <Button secondary onClick={() => setSelected(entry.id)} aria-label={`Manage ${entry.name}`}>Manage</Button>
        </li>)}
      </ul>
      {(page > 0 || page + 1 < data.totalPages) && <ItemPager page={page} setPage={setPage} data={data} />}
    </>}</CatalogRead>
  </>;
}


async function findOpenEdit(storeId, itemId) {
  try {
    const list = await itemApi.list(storeId, { page: 0, status: 'DRAFT', q: '' });
    const reads = await Promise.all(list.items.map(async row => {
      try { return { ...(await itemApi.read(storeId, row.id)), id: row.id, updatedAt: row.updatedAt }; } catch { return null; }
    }));
    return pickOpenEdit(reads.filter(Boolean), itemId);
  } catch {
    return null;
  }
}
function PublishedItem({storeId,id,onDraft,onStock}) {
  const result = useResource(() => catalogApi.read(storeId,id),`${storeId}:published:${id}`);
  const command = useCatalogCommand(storeId,result.reload);
  const destination = useRef(null);
  const edit = useItemAction(draft => onDraft(draft.id, destination.current));

  function editItem(item, step = null) {
    destination.current = step;
    const body = { expectedVersion: item.contentVersion };
    edit.run(async key => {
      // An open edit for this dish is reopened instead of starting a second one.
      const open = await findOpenEdit(storeId, item.id);
      if (open !== null) return { id: open };
      return catalogApi.command(storeId, `/items/${item.id}/amendments`, body, key);
    });
  }

  function reloadItem() {
    command.clearConflict();
    edit.setError(null);
    result.reload();
  }

  return <Resource resource={result}>{data => <>
    <Button secondary className="portal-panel-retry" disabled={command.busy || edit.busy || edit.uncertain} onClick={reloadItem}>
      Refresh item
    </Button>
    <Card title={data.item.name}
      description={data.item.description}
      action={<div className="portal-inline-actions">
        <span className={`portal-chip ${data.item.status === "ENABLED" ? "portal-chip-green" : "portal-chip-neutral"}`}>
          {itemStateLabel(data.item.status)}
        </span>
        {edit.uncertain ? <Button loading={edit.busy} onClick={edit.retry}>Retry opening edit draft</Button>
          : data.capabilities.canEdit && data.item.status !== "ARCHIVED" &&
            <Button loading={edit.busy} disabled={edit.locked || command.busy || !!command.marker}
              onClick={() => editItem(data.item)}>Edit item</Button>}
      </div>}>
      {data.capabilities.canEdit && data.item.status !== "ARCHIVED" &&
        <p className="portal-copy">Edits are saved in a draft. The shop Owner applies them to the catalog.</p>}
      <ErrorBanner error={edit.error}/>
      {data.item.details && <Facts values={Object.fromEntries(Object.entries({
        Ingredients: data.item.details.ingredients, Brand: data.item.details.brand,
        "Storage instructions": data.item.details.storageInstructions,
      }).filter(([, value]) => value))} />}
      {data.readinessReasons?.length > 0 && <div className="content-todo" role="status"><strong>This item cannot be turned on yet</strong>
        <ul>{data.readinessReasons.map(code => <li key={code}>{readinessText(code)}</li>)}</ul></div>}
      <details className="portal-technical"><summary>Technical details</summary><DataFields value={data.item}/></details>
      <CatalogCommandStatus command={command}/>
      <fieldset className="portal-controls" disabled={!data.capabilities.canEdit || command.busy || !!command.marker || command.conflicted || data.item.status === 'ARCHIVED'}>
        {(() => { const toggle = itemToggle(data.item.status, data.readinessReasons); return toggle.label && <>
          <Button secondary disabled={!toggle.action} onClick={() => command.run({path:`/items/${id}/${toggle.action}`,body:{expectedVersion:data.item.version},targetId:id})}>{toggle.label}</Button>
          <span className="portal-toggle-note">{toggle.note}</span></>; })()}
        {data.capabilities.canArchive && <Button secondary className="portal-danger-outline" onClick={() => { if (window.confirm(archiveWarning(data.item.name))) command.run({path:`/items/${id}/archive`,body:{expectedVersion:data.item.version},targetId:id}); }}>Remove item permanently</Button>}
      </fieldset>
    </Card>
    <ItemStock inventory={data.item.inventory} onManage={onStock} />
    <ApprovedGallery key={`${id}:${data.item.contentVersion}`} storeId={storeId} item={data.item} gallery={data.gallery}
      onManage={data.capabilities.canEdit && data.item.status !== "ARCHIVED" ? () => editItem(data.item, "photos") : undefined}
      editing={edit.locked || command.busy || !!command.marker} />
    <Card title="Selling options" description={data.capabilities.canEdit && data.item.status !== "ARCHIVED" ? "To change a price, use Change price. It opens the edit draft; the shop Owner then applies it to the catalog." : undefined}>
      <ErrorBanner error={edit.error}/>
      {data.variants.map(variant => <Availability key={variant.id} entry={variant} item={data.item} storeId={storeId} command={command} kind="variants" canEdit={data.capabilities.canEdit}
        onChangePrice={data.capabilities.canEdit && data.item.status !== "ARCHIVED" ? () => editItem(data.item, "selling") : undefined}
        changing={edit.busy} changeLocked={edit.locked || edit.uncertain || command.busy || !!command.marker}/>)}</Card>
    <Card title="Add-ons" description={data.modifierGroups?.length ? undefined : "This item has no add-ons."}>
      {(data.modifierGroups ?? []).map(group => <section key={group.id} className="form-sub">
        <h3>{group.name}</h3>
        <p className="form-help">{selectionRule(group.minSelections, group.maxSelections)}</p>
        {data.modifierOptions.filter(option => option.groupId === group.id).map(option => <Availability key={option.id} entry={option} item={data.item} storeId={storeId} command={command} kind="options" canEdit={data.capabilities.canEdit}/>)}
      </section>)}
      {data.modifierOptions.filter(option => !(data.modifierGroups ?? []).some(group => group.id === option.groupId)).map(option => <Availability key={option.id} entry={option} item={data.item} storeId={storeId} command={command} kind="options" canEdit={data.capabilities.canEdit}/>)}
    </Card>
    <Ledger key={data.item.version} storeId={storeId} id={id} kind="item" names={Object.fromEntries([...data.variants, ...data.modifierOptions].map(entry => [entry.id, entry.label || entry.name]))}/>
  </>}</Resource>;
}
function Availability({entry,item,command,kind,canEdit,onChangePrice,changing,changeLocked}) {
  const [until,setUntil] = useState('');
  return <section className="portal-variant"><div className="portal-variant-head"><h3>{entry.label || entry.name}</h3>
    {Number.isFinite(entry.priceMinor) && <strong>{money(entry.priceMinor)}</strong>}
    {Number.isFinite(entry.priceDeltaMinor) && <strong>{money(entry.priceDeltaMinor)}</strong>}</div>
    {onChangePrice && <Button secondary className="portal-change-price" loading={changing} disabled={changeLocked} onClick={onChangePrice}>Change price</Button>}
    <details className="portal-technical"><summary>Technical details</summary><DataFields value={entry}/></details>
    <fieldset disabled={!canEdit || !entry.active || item.status === 'ARCHIVED' || command.busy || !!command.marker || command.conflicted}>
      <Field label="Pause until (India time, optional)" type="datetime-local" step="60" value={until}
        min={kolkataNowForPicker()} onChange={setUntil} hint="Pick a date and time. Leave empty to pause until you resume."/>
      <Button secondary onClick={() => command.run({path:`/items/${item.id}/${kind}/${entry.id}/availability`,body:{expectedVersion:item.version,available:false,unavailableUntil:pickerToApi(until)},targetId:item.id,method:'PATCH'})}>Pause selling</Button>
      <Button secondary onClick={() => command.run({path:`/items/${item.id}/${kind}/${entry.id}/availability`,body:{expectedVersion:item.version,available:true,unavailableUntil:null},targetId:item.id,method:'PATCH'})}>Resume selling</Button>
    </fieldset>
  </section>;
}
function StockDetail({storeId,id,configuration}) {
  const result = useResource(() => catalogApi.stock(storeId,id),`${storeId}:stock:${id}`);
  const command = useCatalogCommand(storeId,result.reload);
  return <Resource resource={result}>{stock => <>
    <Button secondary className="portal-panel-retry" disabled={command.busy} onClick={() => { command.clearConflict(); result.reload(); }}>Refresh stock</Button>
    <Card title={stock.name} action={<span className={`portal-chip portal-chip-${stock.active ? "green" : "neutral"}`}>{stock.active ? "Active" : "Inactive"}</span>}>
      <p className="portal-key-value">{availableStock(stock)} <small>{stock.baseUnit === "GRAM" ? "g" : "units"} available</small></p>
      <Facts values={{ "On hand": stock.onHand, Reserved: stock.reserved, "Safety buffer": stock.safetyBuffer }} />
      <details className="portal-technical"><summary>Stock pool details</summary><DataFields value={stock} /></details>
      <CatalogCommandStatus command={command} />
    </Card>
    <StockForm key={stock.version} stock={stock} command={command} configuration={configuration}/>
    <Ledger key={`ledger:${stock.version}`} storeId={storeId} id={id} kind="stock" unit={stock.baseUnit}/>
  </>}</Resource>;
}
function QuantityInput({ label, value, baseUnit, onChange, hint }) {
  const start = displayQuantity(value, baseUnit);
  const [text, setText] = useState(start.text), [unit, setUnit] = useState(start.unit);
  const invalid = text.trim() !== '' && toBaseQuantity(text, unit, baseUnit) === null;
  const emit = (nextText, nextUnit) => onChange(nextText.trim() === '' ? null : toBaseQuantity(nextText, nextUnit, baseUnit));
  return <div className="form-grid">
    <Field label={label} inputMode="decimal" value={text} aria-invalid={invalid || undefined}
      hint={invalid ? (baseUnit === 'GRAM' && unit === 'G' ? 'Type a whole number of grams.' : baseUnit === 'GRAM' ? 'Type kilograms like 2 or 2.5.' : 'Type a whole number.') : hint}
      onChange={next => { setText(next); emit(next, unit); }}/>
    {baseUnit === 'GRAM' && <Select label="Unit" value={unit} onChange={next => { setUnit(next); emit(text, next); }}>
      <option value="KG">Kilograms (kg)</option><option value="G">Grams (g)</option></Select>}
  </div>;
}
const quantityLabels = { receive: 'How much arrived?', count: 'How much do you have now?', waste: 'How much was thrown away?' };
const wasteKinds = [{ id: 'DAMAGE', label: 'Damaged' }, { id: 'SPOILAGE', label: 'Spoiled' }, { id: 'OTHER', label: 'Other reason' }];
function StockForm({stock,command,configuration}) {
  const [operation,setOperation] = useState('receive'), [quantity,setQuantity] = useState(null);
  const [wasteKind,setWasteKind] = useState('DAMAGE'), [note,setNote] = useState('');
  const [buffer,setBuffer] = useState(stock.safetyBuffer), [threshold,setThreshold] = useState(stock.lowStockThreshold), [active,setActive] = useState(stock.active);
  const policy = operation === 'policy';
  const ready = policy ? buffer !== null && threshold !== null : quantity !== null;
  function submit(event) {
    event.preventDefault();
    if (!ready) return;
    const why = reasonFor(operation, wasteKind);
    const body = {expectedVersion:stock.version, reasonCode:why.reasonCode, reason:note.trim() || why.note};
    if (policy) Object.assign(body,{safetyBuffer:buffer,lowStockThreshold:threshold,active});
    else body.quantity = quantity;
    command.run({path:`/stock-units/${stock.id}/${operation}`,body,targetId:stock.id,kind:'stock'});
  }
  const buttons = { receive: 'Add stock', count: 'Save count', waste: 'Remove stock', policy: 'Save alert settings' };
  return <Card title="Update stock" description="Tell us what changed. Your stock numbers are updated right away."><form onSubmit={submit}><fieldset disabled={!configuration.canEdit || command.busy || !!command.marker || command.conflicted}>
    <ChoiceCards label="What do you want to do?" value={operation} onChange={next => { setOperation(next); setQuantity(null); }} options={stockOperations(configuration.canManageStockPolicy)}/>
    {policy ? <>
      <QuantityInput key="buffer" label="Keep this much aside (not for sale)" value={stock.safetyBuffer} baseUnit={stock.baseUnit} onChange={setBuffer}/>
      <QuantityInput key="threshold" label="Warn me when stock falls to" value={stock.lowStockThreshold} baseUnit={stock.baseUnit} onChange={setThreshold}/>
      <Check checked={active} onChange={setActive}>This stock list is in use</Check></>
      : <QuantityInput key={operation} label={quantityLabels[operation]} value={null} baseUnit={stock.baseUnit} onChange={setQuantity}/>}
    {operation === 'waste' && <Select label="Why?" value={wasteKind} onChange={setWasteKind}>{wasteKinds.map(kind => <option key={kind.id} value={kind.id}>{kind.label}</option>)}</Select>}
    <Field label="Note (optional)" value={note} maxLength={2000} hint="Anything you want to remember about this change." onChange={setNote}/>
    <Button type="submit" disabled={!ready}>{buttons[operation]}</Button>
  </fieldset></form></Card>;
}
function Ledger({storeId,id,kind,names,unit}) {
  const [page,setPage] = useState(0);
  const result = useResource(() => kind === 'stock' ? catalogApi.movements(storeId,id,page) : catalogApi.events(storeId,id,page),`${storeId}:${id}:${kind}:${page}`);
  return <Card title={kind === 'stock' ? 'Stock history' : 'History of this item'} description="Newest first.">
    <Resource resource={result}>{data => <>
      {kind === 'stock' ? <StockTimeline movements={data.items} unit={unit}/> : <ItemEventTimeline events={data.items} names={names}/>}
      <ItemPager page={page} setPage={setPage} data={data}/></>}</Resource></Card>;
}
function CustomerPreview({storeId,configuration}) {
  const [filters, setFilters] = useState({}), [query, setQuery] = useState({}), [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null), [filterError, setFilterError] = useState("");
  const result = useResource(() => catalogApi.customer(storeId, { ...query, page }), `${storeId}:customer:${page}:${JSON.stringify(query)}`);
  if (selected) return <><Button secondary className="portal-panel-retry" onClick={() => setSelected(null)}>
    <Icon name="back" size={17} /> Back to customer results</Button><CustomerItem storeId={storeId} id={selected}/></>;

  function update(name, value) {
    setFilters(previous => ({ ...previous, [name]: value }));
    setFilterError("");
  }
  function apply(event) {
    event.preventDefault();
    const minPrice = rupeeInputToPaise(filters.minPrice);
    const maxPrice = rupeeInputToPaise(filters.maxPrice);
    if (minPrice === null || maxPrice === null) {
      setFilterError("Enter prices in rupees with up to two decimal places.");
      return;
    }
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      setFilterError("The maximum price must be at least the minimum price.");
      return;
    }
    setPage(0);
    setQuery(Object.fromEntries(Object.entries({ ...filters, minPrice, maxPrice }).filter(([, value]) => value !== "" && value != null)));
  }
  function clear() {
    setFilters({});
    setQuery({});
    setPage(0);
    setFilterError("");
  }

  return <>
    <div className="portal-list-tools portal-section-header">
      <div><h2>Customer catalog preview</h2><p>See the visible menu and prices. Delivery eligibility is checked in the customer app.</p></div>
      {!result.error && <Button secondary onClick={result.reload}>Refresh preview</Button>}
    </div>
    <form className="portal-catalog-filters portal-preview-filters" onSubmit={apply}>
      <Select label="Category" value={filters.categoryId} onChange={value => update("categoryId", value)}><option value="">All categories</option>
        {configuration.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
      </Select>
      <Select label="Dietary preference" value={filters.dietary} onChange={value => update("dietary", value)}>
        <option value="">Any preference</option><option value="VEG">Vegetarian</option>
        <option value="VEGAN">Vegan</option><option value="NON_VEG">Non-vegetarian</option>
      </Select>
      <Field label="Minimum price (₹)" inputMode="decimal" value={filters.minPrice} onChange={value => update("minPrice", value)}
        aria-describedby={filterError ? "portal-price-error" : undefined} maxLength={20} />
      <Field label="Maximum price (₹)" inputMode="decimal" value={filters.maxPrice} onChange={value => update("maxPrice", value)}
        aria-describedby={filterError ? "portal-price-error" : undefined} maxLength={20} />
      {filterError && <p id="portal-price-error" className="portal-form-error" role="alert">{filterError}</p>}
      <div className="portal-preview-actions">
        <Check checked={filters.inStock === "true"} onChange={checked => update("inStock", checked ? "true" : "")}>Available items only</Check>
        <div className="portal-inline-actions">
          <Button type="submit">Apply filters</Button>
          {(Object.values(filters).some(Boolean) || Object.keys(query).length > 0) && <Button secondary type="button" onClick={clear}>Clear</Button>}
        </div>
      </div>
    </form>
    <CatalogRead resource={result} name="the customer preview">{data => <>
      {!data.items.length && <CatalogEmpty title={Object.keys(query).length ? "No items match these filters" : "No customer-visible items"}>
        {Object.keys(query).length ? "Try a different category, price range, or availability filter."
          : "Enabled items appear here when they meet customer catalog requirements."}
      </CatalogEmpty>}
      <ul className="portal-records">{data.items.map(item => <li key={item.id} className="portal-record">
        <div><h3>{item.name}</h3>{Number.isFinite(item.fromPriceMinor) && <p>From {money(item.fromPriceMinor)}</p>}</div>
        <span className={`portal-chip portal-chip-${item.available ? "green" : "neutral"}`}>
          {item.available ? "Available" : item.availabilityReason === "STORE_CLOSED" ? "Shop closed" : "Unavailable"}
        </span>
        <Button secondary aria-label={`Customer detail for ${item.name}`} onClick={() => setSelected(item.id)}>View item</Button>
      </li>)}</ul>
      {(page > 0 || page + 1 < data.totalPages) && <ItemPager page={page} setPage={setPage} data={data} />}
    </>}</CatalogRead>
  </>;
}

function CustomerItem({storeId,id}) {
  const result = useResource(() => catalogApi.customerDetail(storeId,id),`${storeId}:customer-detail:${id}`);
  return <Resource resource={result}>{data => {
    const view = customerItemView(data);
    return <section className="portal-cust" aria-label={`How customers see ${view.name}`}>
      <p className="portal-cust-lead">This is how customers see this item.</p>
      <div className="portal-cust-top">
        {data.photos?.length > 0 && <div className="portal-cust-photos">
          {data.photos.map(photo => <CustomerPhoto key={photo.id} storeId={storeId} id={id} photo={photo} />)}
        </div>}
        <div className="portal-cust-info">
          <h2>{view.name}</h2>
          {view.description && <p className="portal-cust-desc">{view.description}</p>}
          <div className="portal-cust-chips">
            {view.diet && <span className={`portal-status portal-status-${view.diet.tone}`}><i aria-hidden="true"/>{view.diet.label}</span>}
            <span className={`portal-status portal-status-${view.availability.tone}`}><i aria-hidden="true"/>{view.availability.label}</span>
            {view.rating && <span className="portal-status portal-status-grey">★ {view.rating.stars} ({view.rating.count})</span>}
          </div>
          {view.allergens && <p className="portal-cust-note">{view.allergens}</p>}
        </div>
      </div>
      {view.variants.length > 0 && <div className="portal-cust-block">
        <h3>Sizes and prices</h3>
        <ul className="portal-cust-variants">{view.variants.map(variant => <li key={variant.id} className={variant.available ? "" : "is-off"}>
          <div>
            <strong>{variant.label}</strong>
            <span>{variant.available ? "Available" : "Not available now"}{variant.limit ? ` · ${variant.limit}` : ""}</span>
          </div>
          <div className="portal-cust-price">
            {Number.isFinite(variant.priceMinor) && <strong>{money(variant.priceMinor)}</strong>}
            {variant.strikeMinor !== null && <><s>{money(variant.strikeMinor)}</s><em>{variant.offPercent}% off</em></>}
          </div>
        </li>)}</ul>
      </div>}
      {view.groups.map(group => <div key={group.id} className="portal-cust-block">
        <h3>{group.name} <span>{group.rule}</span></h3>
        <ul className="portal-cust-variants">{group.options.map(option => <li key={option.id} className={option.available ? "" : "is-off"}>
          <div><strong>{option.name}</strong>{!option.available && <span>Not available now</span>}</div>
          <div className="portal-cust-price">{option.extraMinor !== null ? <strong>+ {money(option.extraMinor)}</strong> : <span>Free</span>}</div>
        </li>)}</ul>
      </div>)}
      {view.facts.length > 0 && <div className="portal-cust-block">
        <h3>More about this item</h3>
        <dl className="portal-cust-facts">{view.facts.map(([label, value]) => <React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}</dl>
      </div>}
    </section>;
  }}</Resource>;
}

function CustomerPhoto({storeId,id,photo}) {
  const [url,setUrl] = useState(null), [error,setError] = useState(null);
  useEffect(() => {
    let active = true, objectUrl;
    catalogApi.customerPhoto(storeId,id,photo.id).then(blob => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(failure => { if (active) setError(failure); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  },[storeId,id,photo.id]);
  return <><ErrorBanner error={error}/>{url && <img src={url} alt="Item photo as customers see it"/>}</>;
}
