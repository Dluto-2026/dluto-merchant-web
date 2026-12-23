import React, { useState } from 'react';
import { Button, Card, Check, ErrorBanner, Field } from '../ui';
import { Select, Resource, useResource, ItemPager } from './shared';
import { catalogApi } from './catalogApi';
import { useItemAction } from './itemAction';
import { ALLERGEN_CODES, DIETS, PREPARATION_STATES, allergenLabel, factFields, gramsToMg, mgToGrams, paiseToRupees, rupeesToPaise, typeHint, typeLabel, unitLabel } from './contentForm';
import { contentProblems } from './reviewSummary';

const factLimits = {ingredients:4000,brand:256,manufacturer:512,storageInstructions:2000,cookingInstructions:2000,preparationState:128,species:128,countryOfOrigin:128};
const initialContent = () => ({ type:'RESTAURANT_DISH', dietary:'UNKNOWN', allergenStatus:'UNKNOWN', allergens:[], facts:{}, additionalCategoryIds:[], packs:[], existingSectionId:null, existingPoolId:null, modifierGroups:[] });

export function WholeField({ label, value, onChange, min = 0, max = 1000000000, hint }) {
  return <Field label={label} hint={hint} type="number" inputMode="numeric" min={min} max={max} step="1" value={value ?? ''}
    onChange={text => { if (text === '') onChange(null); else if (/^\d+$/.test(text) && Number.isSafeInteger(Number(text))) onChange(Number(text)); }}/>
}
// Kept for the customer-view filters, which still pick from plain codes.
export function Choices({ label, value, onChange, values, blank = false }) {
  return <Select label={label} value={value} onChange={onChange}>{blank && <option value="">None</option>}
    {values.map(option => <option key={option} value={option}>{option}</option>)}</Select>;
}

export function ChoiceCards({ label, value, options, onChange }) {
  return <fieldset className="choice-group"><legend>{label}</legend>
    <div className="choice-cards" role="radiogroup" aria-label={label}>
      {options.map(option => <button key={option.id} type="button" role="radio" aria-checked={value === option.id}
        className={`choice-card${value === option.id ? ' on' : ''}`} onClick={() => onChange(option.id)}>
        <strong>{option.label}</strong>{option.hint && <small>{option.hint}</small>}</button>)}
    </div></fieldset>;
}

function TextArea({ label, value, onChange, hint, max, required }) {
  return <label className="field"><span>{label}{required && <b> *</b>}</span>
    <textarea rows={3} maxLength={max} value={value ?? ''} onChange={event => onChange(event.target.value)}/>
    {hint && <small>{hint}</small>}</label>;
}

// A number the person types in everyday units (rupees, grams); the form stores whole paise or milligrams.
function UnitField({ label, value, onChange, toText, fromText, hint, bad }) {
  const [text, setText] = useState(() => toText(value));
  const invalid = text !== '' && fromText(text) === null;
  return <Field label={label} inputMode="decimal" value={text} hint={invalid ? bad : hint} aria-invalid={invalid || undefined}
    onChange={next => { setText(next); if (next.trim() === '') onChange(null); else { const parsed = fromText(next); if (parsed !== null) onChange(parsed); } }}/>;
}
const MoneyField = ({ allowNegative = false, ...props }) => <UnitField {...props} toText={paiseToRupees}
  fromText={text => rupeesToPaise(text, { allowNegative })} bad="Type rupees like 49 or 49.50."/>;
const GramsField = props => <UnitField {...props} toText={mgToGrams} fromText={gramsToMg} bad="Type grams like 12 or 12.5."/>;

export function ScopedReference({ storeId, kind, value, onChange, label }) {
  const [page, setPage] = useState(0);
  const result = useResource(() => kind === 'pool' ? catalogApi.stocks(storeId,page) : catalogApi.sections(storeId,page), `${storeId}:${kind}:${page}`);
  return <Resource resource={result}>{data => <>
    <Select label={label} value={value} onChange={id => onChange(id || null)}>
      <option value="">Use what was set in Selling options</option>
      {value && !data.items.some(entry => entry.id === value) && <option value={value}>Current choice</option>}
      {data.items.filter(entry => entry.active).map(entry => <option key={entry.id} value={entry.id}>{entry.name}{entry.baseUnit ? ` (${unitLabel(entry.baseUnit === 'GRAM' ? 'GRAM' : 'COUNT').toLowerCase()})` : ''}</option>)}
    </Select>{(page > 0 || data.totalPages > 1) && <ItemPager page={page} setPage={setPage} data={data}/>}
  </>}</Resource>;
}

const nutritionGrams = [['proteinMilligrams', 'Protein (grams)'], ['fatMilligrams', 'Fat (grams)'], ['carbohydrateMilligrams', 'Carbohydrates (grams)'], ['sugarMilligrams', 'Sugar (grams)']];

export default function CatalogContentEditor({ storeId, draft, configuration, editable, onAccepted }) {
  const [value, setValue] = useState(() => draft.catalog || initialContent());
  const dirty = JSON.stringify(value) !== JSON.stringify(draft.catalog || initialContent());
  const action = useItemAction(onAccepted, dirty);
  const update = (key, next) => setValue(previous => ({...previous, [key]:next}));
  const fact = (key, next) => update('facts', {...value.facts, [key]:next});
  const problems = contentProblems({ catalog: value });
  const types = configuration.productTypes?.length ? configuration.productTypes : ['RESTAURANT_DISH'];
  const { primary, more } = factFields(value.type);
  function save(event) {
    event.preventDefault();
    const body = {expectedVersion:draft.version, catalog:value};
    action.run(key => catalogApi.command(storeId, `/item-onboarding/${draft.id}/catalog-content`, body, key, 'PATCH'));
  }
  function pickType(type) { setValue(old => ({...old, type, dietary: type === 'RAW_MEAT' ? 'NON_VEG' : old.dietary})); }
  function setPack(variantId, key, next) {
    const current = value.packs.find(pack => pack.variantId === variantId) || {variantId,quantity:1,unit:'COUNT',count:1,minOrderQuantity:1,maxOrderQuantity:10};
    update('packs', [...value.packs.filter(pack => pack.variantId !== variantId), {...current,[key]:next}]);
  }
  function setGroup(index, next) { update('modifierGroups', value.modifierGroups.map((group,i) => i === index ? next : group)); }
  function renderFact(spec) {
    const current = value.facts?.[spec.key];
    if (spec.kind === 'prep') {
      const known = PREPARATION_STATES.some(([code]) => code === current);
      return <Select key={spec.key} label={`${spec.label}${spec.required ? ' *' : ''}`} value={current} onChange={next => fact(spec.key, next || null)}>
        <option value="">Choose…</option>{current && !known && <option value={current}>{current}</option>}
        {PREPARATION_STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</Select>;
    }
    if (spec.kind === 'area') return <TextArea key={spec.key} label={spec.label} hint={spec.hint} required={spec.required} max={factLimits[spec.key]}
      value={current} onChange={next => fact(spec.key, next || null)}/>;
    return <Field key={spec.key} label={spec.label} hint={spec.hint} required={spec.required} maxLength={factLimits[spec.key]}
      value={current} onChange={next => fact(spec.key, next || null)}/>;
  }
  return <Card title="Product content" description="What customers read about this item: what it is, what is in it, and what to know before ordering.">
    <ErrorBanner error={action.error}/>
    {action.uncertain && <Button onClick={action.retry}>Retry exact content save</Button>}
    {problems.length > 0 && <div className="content-todo" role="status"><strong>Still needed before this can be published</strong>
      <ul>{problems.map(text => <li key={text}>{text}</li>)}</ul></div>}
    <form onSubmit={save}><fieldset disabled={!editable || action.locked}>
      <section className="form-section"><h3>What kind of item is it?</h3>
        <ChoiceCards label="Item type" value={value.type} onChange={pickType}
          options={types.map(type => ({ id: type, label: typeLabel(type), hint: typeHint(type) }))}/></section>
      <section className="form-section"><h3>Food type and allergens</h3>
        <ChoiceCards label="Food type *" value={value.dietary} onChange={next => update('dietary', next)}
          options={value.type === 'RAW_MEAT' ? DIETS.filter(diet => diet.id === 'NON_VEG') : DIETS}/>
        <ChoiceCards label="Does it contain allergens? *" value={value.allergenStatus}
          onChange={next => setValue(old => ({...old, allergenStatus: next, allergens: next === 'DECLARED' ? old.allergens : []}))}
          options={[{ id: 'NONE_DECLARED', label: 'No allergens', hint: 'None of the common allergens' }, { id: 'DECLARED', label: 'Yes, it contains allergens', hint: 'Tick them below' }]}/>
        {value.allergenStatus === 'DECLARED' && <div className="allergen-grid" role="group" aria-label="Allergens it contains">
          {ALLERGEN_CODES.map(code => <Check key={code} checked={value.allergens.includes(code)}
            onChange={checked => update('allergens', checked ? [...value.allergens, code] : value.allergens.filter(item => item !== code))}>{allergenLabel(code)}</Check>)}</div>}
      </section>
      <section className="form-section"><h3>About the item</h3>
        {primary.map(renderFact)}
        <details className="form-more"><summary>More details (optional)</summary>{more.map(renderFact)}</details>
      </section>
      <section className="form-section"><details className="form-more" open={!!value.facts?.nutrition}><summary>Nutrition facts (optional)</summary>
        <Check checked={!!value.facts?.nutrition} onChange={checked => fact('nutrition', checked ? {basisQuantity:100,basisUnit:'GRAM'} : null)}>Add nutrition facts</Check>
        {value.facts?.nutrition && <div className="form-grid">
          <WholeField label="Amounts are for" value={value.facts.nutrition.basisQuantity} min={1} onChange={next => fact('nutrition',{...value.facts.nutrition,basisQuantity:next})}/>
          <Select label="Measured in" value={value.facts.nutrition.basisUnit} onChange={next => fact('nutrition',{...value.facts.nutrition,basisUnit:next})}>
            {['GRAM','MILLILITRE','COUNT'].map(unit => <option key={unit} value={unit}>{unitLabel(unit)}</option>)}</Select>
          <WholeField label="Energy (kcal)" value={value.facts.nutrition.energyKcal} onChange={next => fact('nutrition',{...value.facts.nutrition,energyKcal:next})}/>
          {nutritionGrams.map(([key, label]) => <GramsField key={key} label={label} value={value.facts.nutrition[key]} onChange={next => fact('nutrition',{...value.facts.nutrition,[key]:next})}/>)}
          <WholeField label="Sodium (milligrams)" value={value.facts.nutrition.sodiumMilligrams} onChange={next => fact('nutrition',{...value.facts.nutrition,sodiumMilligrams:next})}/>
        </div>}</details></section>
      <section className="form-section"><h3>Where it appears</h3>
        {configuration.categories.filter(category => category.id !== draft.details?.categoryId).length > 0 &&
          <details className="form-more" open={value.additionalCategoryIds.length > 0}>
            <summary>Also show under other categories (optional){value.additionalCategoryIds.length ? ` · ${value.additionalCategoryIds.length} chosen` : ''}</summary>
            <div className="allergen-grid">{configuration.categories.filter(category => category.id !== draft.details?.categoryId).map(category =>
              <Check key={category.id} checked={value.additionalCategoryIds.includes(category.id)}
                onChange={checked => update('additionalCategoryIds', checked ? [...value.additionalCategoryIds, category.id] : value.additionalCategoryIds.filter(id => id !== category.id))}>{category.name}</Check>)}</div>
          </details>}
        <details className="form-more"><summary>Menu section and stock link (optional)</summary>
          <ScopedReference storeId={storeId} kind="section" label="Menu section" value={value.existingSectionId} onChange={next => update('existingSectionId',next)}/>
          <ScopedReference storeId={storeId} kind="pool" label="Take stock from" value={value.existingPoolId} onChange={next => update('existingPoolId',next)}/></details>
      </section>
      {draft.variants.length > 0 && <section className="form-section"><h3>Size and order limits</h3>
        <p className="form-help">Optional. Say how big each option is and how many a customer can order.</p>
        {draft.variants.map(variant => { const pack = value.packs.find(entry => entry.variantId === variant.id); return <div key={variant.id} className="form-sub">
          <h4>{variant.label} · ₹{paiseToRupees(variant.priceMinor)}</h4>
          <Check checked={!!pack} onChange={checked => checked ? setPack(variant.id,'quantity',1) : update('packs',value.packs.filter(entry => entry.variantId !== variant.id))}>Set size and limits for this option</Check>
          {pack && <div className="form-grid">
            <WholeField label="Size" min={1} value={pack.quantity} onChange={next => setPack(variant.id,'quantity',next)}/>
            <Select label="Size is in" value={pack.unit} onChange={next => setPack(variant.id,'unit',next)}>{['COUNT','GRAM','MILLILITRE'].map(unit => <option key={unit} value={unit}>{unitLabel(unit)}</option>)}</Select>
            <WholeField label="Number of pieces" min={1} value={pack.count} onChange={next => setPack(variant.id,'count',next)}/>
            <MoneyField label="Printed price (MRP)" value={pack.mrpMinor} hint={`Leave empty if none. At least ₹${paiseToRupees(variant.priceMinor)}.`} onChange={next => setPack(variant.id,'mrpMinor',next)}/>
            <WholeField label="Fewest per order" min={1} value={pack.minOrderQuantity} onChange={next => setPack(variant.id,'minOrderQuantity',next)}/>
            <WholeField label="Most per order" min={1} value={pack.maxOrderQuantity} onChange={next => setPack(variant.id,'maxOrderQuantity',next)}/>
            <details className="form-more form-wide"><summary>More (optional)</summary><div className="form-grid">
              <WholeField label="Fewest pieces" value={pack.minPieces} onChange={next => setPack(variant.id,'minPieces',next)}/>
              <WholeField label="Most pieces" value={pack.maxPieces} onChange={next => setPack(variant.id,'maxPieces',next)}/>
              <WholeField label="Fewest servings" value={pack.minServings} onChange={next => setPack(variant.id,'minServings',next)}/>
              <WholeField label="Most servings" value={pack.maxServings} onChange={next => setPack(variant.id,'maxServings',next)}/>
              <Field label="Cut (for meat)" hint="For example: Curry cut" value={pack.cut} maxLength={128} onChange={next => setPack(variant.id,'cut',next || null)}/></div></details>
          </div>}</div>; })}</section>}
      <section className="form-section"><h3>Add-ons</h3>
        <p className="form-help">Extras a customer can choose, like extra cheese or a cold drink. Optional.</p>
        {value.modifierGroups.map((group,index) => <div key={group.id || index} className="form-sub">
          <Field label="Add-on group name" hint="For example: Extras" value={group.name} maxLength={128} onChange={name => setGroup(index,{...group,name})}/>
          <div className="form-grid">
            <WholeField label="Customer must choose at least" max={50} value={group.minSelections} onChange={next => setGroup(index,{...group,minSelections:next})}/>
            <WholeField label="Customer can choose at most" max={50} value={group.maxSelections} onChange={next => setGroup(index,{...group,maxSelections:next})}/></div>
          {group.options.map((option,optionIndex) => <ModifierOption key={option.id || optionIndex} option={option} storeId={storeId}
            onChange={next => setGroup(index,{...group,options:group.options.map((entry,i) => i === optionIndex ? next : entry)})}
            onRemove={() => setGroup(index,{...group,options:group.options.filter((_,i) => i !== optionIndex)})}/>)}
          <div className="form-actions">
            <Button type="button" secondary disabled={group.options.length >= 50} onClick={() => setGroup(index,{...group,options:[...group.options,{id:null,name:'',priceDeltaMinor:0,maxQuantity:1,defaultQuantity:0,stockUnitId:null,stockBaseUnit:null,consumptionQuantity:null}]})}>Add an option</Button>
            <Button type="button" secondary onClick={() => update('modifierGroups',value.modifierGroups.filter((_,i) => i !== index))}>Remove this group</Button></div>
        </div>)}
        <Button type="button" secondary disabled={value.modifierGroups.length >= 10} onClick={() => update('modifierGroups',[...value.modifierGroups,{id:null,name:'',minSelections:0,maxSelections:1,options:[]}])}>Add an add-on group</Button>
      </section>
      <Button type="submit" disabled={!dirty && !!draft.catalog} loading={action.busy}>Save product content</Button>
    </fieldset></form>
  </Card>;
}
function ModifierOption({ option, storeId, onChange, onRemove }) {
  return <fieldset className="form-sub option-box"><Field label="Option name" hint="For example: Extra cheese" value={option.name} maxLength={128} onChange={name => onChange({...option,name})}/>
    <div className="form-grid">
      <MoneyField label="Extra price (₹)" allowNegative value={option.priceDeltaMinor} hint="Use 0 for free." onChange={next => onChange({...option,priceDeltaMinor:next ?? 0})}/>
      <WholeField label="Most a customer can add" min={1} value={option.maxQuantity} onChange={next => onChange({...option,maxQuantity:next})}/>
      <WholeField label="Added by default" value={option.defaultQuantity} onChange={next => onChange({...option,defaultQuantity:next})}/></div>
    <details className="form-more"><summary>Track stock for this option (optional)</summary>
      <ScopedReference storeId={storeId} kind="pool" label="Take stock from" value={option.stockUnitId} onChange={stockUnitId => onChange({...option,stockUnitId,stockBaseUnit:stockUnitId ? 'COUNT' : null,consumptionQuantity:stockUnitId ? 1 : null})}/>
      {option.stockUnitId && <div className="form-grid">
        <Select label="Stock is counted in" value={option.stockBaseUnit} onChange={stockBaseUnit => onChange({...option,stockBaseUnit})}>{['COUNT','GRAM'].map(unit => <option key={unit} value={unit}>{unitLabel(unit)}</option>)}</Select>
        <WholeField label="Stock used per option" min={1} value={option.consumptionQuantity} onChange={consumptionQuantity => onChange({...option,consumptionQuantity})}/></div>}</details>
    <Button type="button" secondary onClick={onRemove}>Remove this option</Button>
  </fieldset>;
}
