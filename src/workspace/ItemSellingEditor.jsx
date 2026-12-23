import React, { useState } from "react";
import { Button, Card, Check, Field, Notice } from "../ui";
import { Select } from "./shared";
import { itemApi } from "./itemsApi";
import { useItemAction } from "./itemAction";
import ItemActionStatus from "./ItemActionStatus";
import { positiveInteger, priceMinor, rupees } from "./itemValues";
import { packText } from "./reviewSummary";

const blank = { label: "", unit: "COUNT", packQuantity: "1", price: "", consumption: "" };
export default function ItemSellingEditor({ storeId, draft, configuration, editable, onAccepted }) {
  const [editing, setEditing] = useState(null), [variant, setVariant] = useState(blank);
  const [setup, setSetup] = useState(() => ({ mode: draft.selling?.mode || "MANUAL",
    manualAvailable: draft.selling?.manualAvailable ?? true, poolName: draft.selling?.newPool?.name || "",
    poolUnit: draft.selling?.newPool?.unit || "COUNT", physicalBasis: draft.selling?.newPool?.physicalBasis || "",
    sectionName: draft.section?.name || "" }));
  const action = useItemAction(onAccepted, !!editing), limits = configuration.limits;
  const variants = draft.variants || [], tracked = draft.selling?.mode === "TRACKED";
  function edit(value) {
    setVariant(value ? { ...value, packQuantity: String(value.packQuantity), price: rupees(value.priceMinor),
      consumption: value.consumption == null ? "" : String(value.consumption) } :
      { ...blank, unit: draft.selling?.newPool?.unit || "COUNT" });
    setEditing({ kind: "variant", id: value?.id }); action.setError(null);
  }
  function saveVariant(event) {
    event.preventDefault();
    try {
      const input = { label: variant.label.trim(), unit: variant.unit, currency: "INR",
        packQuantity: positiveInteger(variant.packQuantity, limits.maxQuantity, "Pack quantity"),
        priceMinor: priceMinor(variant.price, limits.maxPriceMinor),
        consumption: variant.consumption === "" ? null : positiveInteger(variant.consumption, limits.maxQuantity, "Stock consumed") };
      if (tracked && (input.consumption == null || input.unit !== draft.selling.newPool.unit))
        throw new Error("Use the tracked pool unit and enter the stock consumed per pack.");
      const body = { expectedVersion: draft.version, variant: input }, id = editing.id;
      action.run(key => itemApi.variant(storeId, draft.id, id, body, key));
    } catch (error) { action.setError(error); }
  }
  function saveSetup(event) {
    event.preventDefault();
    const isTracked = setup.mode === "TRACKED";
    const body = { expectedVersion: draft.version, mode: setup.mode, manualAvailable: setup.manualAvailable,
      poolName: isTracked ? setup.poolName.trim() : null, poolUnit: isTracked ? setup.poolUnit : null,
      physicalBasis: isTracked ? setup.physicalBasis.trim() : null, sectionName: setup.sectionName.trim() || null };
    action.run(key => itemApi.selling(storeId, draft.id, body, key));
  }
  const updateVariant = (key, value) => setVariant(previous => ({ ...previous, [key]: value }));
  const updateSetup = (key, value) => setSetup(previous => ({ ...previous, [key]: value }));
  return <>
    <ItemActionStatus action={action}/>
    <Card title="Selling options" description="Add each size or portion you sell, with its price. Nothing goes live until it is published.">
      {!variants.length && <p>No selling options added.</p>}
      <ul className="item-rows">{variants.map(value => <li key={value.id}>
        <div><strong>{value.label}</strong><p>{packText(value.packQuantity, value.unit)} · ₹{rupees(value.priceMinor)}
          {value.consumption != null && ` · Uses ${packText(value.consumption, value.unit)} of stock`}</p></div>
        {editable && !editing && <div className="workspace-actions">
          <Button secondary disabled={action.locked} onClick={() => edit(value)}>Edit {value.label}</Button>
          <Button secondary disabled={action.locked} onClick={() => action.run(key => itemApi.removeVariant(storeId,
            draft.id, value.id, { expectedVersion: draft.version }, key))}>Remove {value.label}</Button>
        </div>}
      </li>)}</ul>
      {editable && !editing && <Button secondary disabled={action.locked || variants.length >= limits.maxVariants}
        onClick={() => edit(null)}>Add selling option</Button>}
      {editing?.kind === "variant" && <form onSubmit={saveVariant}>
        <h3>{editing.id ? "Edit selling option" : "New selling option"}</h3>
        <fieldset disabled={action.locked}>
          <Field label="Name" required maxLength={128} value={variant.label} hint="For example: Half, Full, 500 g" onChange={value => updateVariant("label", value)}/>
          <Select label="Sold by" value={variant.unit} onChange={value => updateVariant("unit", value)}>
            {configuration.units.map(unit => <option key={unit} value={unit}>{unit === "GRAM" ? "Grams" : "Pieces"}</option>)}
          </Select>
          <Field label="How much in one pack" required maxLength={20} inputMode="numeric" value={variant.packQuantity} hint="For example: 1 piece, or 500 grams" onChange={value => updateVariant("packQuantity", value)}/>
          <Field label="Price (₹)" required maxLength={20} inputMode="decimal" value={variant.price} onChange={value => updateVariant("price", value)} hint="For example, 49.50"/>
          <Field label="Stock used for each one sold" required={tracked} maxLength={20} inputMode="numeric" value={variant.consumption}
            onChange={value => updateVariant("consumption", value)} hint="Only needed if you track stock. This does not add stock."/>
        </fieldset>
        <div className="workspace-actions"><Button type="submit" disabled={action.locked} loading={action.busy}>Save selling option</Button>
          <Button secondary disabled={action.locked} onClick={() => setEditing(null)}>Cancel</Button></div>
      </form>}
    </Card>
    <Card title="Availability">
      <p>{draft.selling ? (tracked ? `Stock is tracked · ${draft.selling.newPool.name} (${draft.selling.newPool.unit === "GRAM" ? "grams" : "pieces"})` :
        `You turn it on or off yourself. Right now: ${draft.selling.manualAvailable ? "available" : "not available"}.`) : "Availability has not been set."}</p>
      {draft.section && <p>New menu section: {draft.section.name}</p>}
      <Notice>Stock starts at zero when the item is published. You add stock later from Items & stock.</Notice>
      {editable && !editing && <Button secondary disabled={action.locked} onClick={() => { setSetup({ mode: draft.selling?.mode || "MANUAL", manualAvailable: draft.selling?.manualAvailable ?? true,
        poolName: draft.selling?.newPool?.name || "", poolUnit: draft.selling?.newPool?.unit || "COUNT",
        physicalBasis: draft.selling?.newPool?.physicalBasis || "", sectionName: draft.section?.name || "" });
        setEditing({ kind: "setup" }); action.setError(null); }}>
        Change availability</Button>}
      {editing?.kind === "setup" && <form onSubmit={saveSetup}>
        <fieldset disabled={action.locked}>
          <Select label="How do you manage availability?" value={setup.mode} onChange={value => updateSetup("mode", value)}>
            <option value="MANUAL">I turn it on or off myself</option><option value="TRACKED">Track stock with a new stock list</option>
          </Select>
          {setup.mode === "MANUAL" ? <Check checked={setup.manualAvailable} onChange={value => updateSetup("manualAvailable", value)}>Available as soon as the item is turned on</Check> : <>
            <Field label="Name of the new stock list" required maxLength={128} value={setup.poolName} onChange={value => updateSetup("poolName", value)}/>
            <Select label="Stock is counted in" value={setup.poolUnit} onChange={value => updateSetup("poolUnit", value)}>
              {configuration.units.map(unit => <option key={unit} value={unit}>{unit === "GRAM" ? "Grams" : "Pieces"}</option>)}
            </Select>
            <Field label="What stock is this?" required maxLength={256} value={setup.physicalBasis}
              onChange={value => updateSetup("physicalBasis", value)} hint="For example: Basmati rice in the kitchen. All options share it."/>
            <p>Every option must be sold in this unit and say how much stock one pack uses.</p>
          </>}
          <Field label="New menu section (optional)" maxLength={128} value={setup.sectionName} onChange={value => updateSetup("sectionName", value)}/>
        </fieldset>
        <div className="workspace-actions"><Button type="submit" disabled={action.locked} loading={action.busy}>Save availability</Button>
          <Button secondary disabled={action.locked} onClick={() => setEditing(null)}>Cancel</Button></div>
      </form>}
    </Card>
  </>;
}
