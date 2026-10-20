import React, {useState} from 'react';
import {Button, Card, Check, Field, Icon, Notice, Upload, Verified, clone} from './ui';

function Guidelines({onClick}) { return <button className="text-button guideline-button" onClick={onClick}><Icon name="info" size={17}/>Guidelines</button>; }
function CheckAction({state, changed, busy, onClick, children = 'Verify'}) {
  return state?.status === 'VERIFIED' && !changed ? <Verified state={state}/> : <Button secondary className="compact" disabled={busy || state?.status === 'PENDING'} onClick={onClick}>{state?.status === 'PENDING' ? <Verified state={state}/> : children}</Button>;
}
function Select({label, value, onChange, children, disabled, required}) {
  return <label className={`field ${disabled ? 'disabled' : ''}`}><span>{label}{required && <b> *</b>}</span><select value={value ?? ''} disabled={disabled} onChange={e => onChange(e.target.value)}>{children}</select></label>;
}
export function InformationStep({data, snapshot, update, busy, onVerify, onContact, onGuidelines, configuration}) {
  const contacts = data.contactDetails, location = data.locationInfo, checks = snapshot.verifications;
  function phone(role, number) { update('contactDetails',role,{...contacts[role],number}); }
  const changed = (section,field) => JSON.stringify(data[section]?.[field]) !== JSON.stringify(snapshot.data?.[section]?.[field]);
  const [locationError,setLocationError] = useState('');
  function locate() {
    if(!navigator.geolocation){setLocationError('Your browser does not support location. Enter coordinates manually.');return;}
    navigator.geolocation.getCurrentPosition(position => {
      update('locationInfo',null,{...location,latitude:position.coords.latitude,longitude:position.coords.longitude});
      setLocationError('');
    },()=>setLocationError('Location could not be retrieved. Enter coordinates manually.'),{enableHighAccuracy:true,timeout:10000});
  }
  return <>
    <Card title="Business information" description="Tell us what kind of shop or business you operate">
      <Field label="Business name" required value={data.businessInfo.businessName} onChange={value => update('businessInfo','businessName',value)} maxLength={120}/>
      <Select label="Business type" value={data.businessInfo.businessType} onChange={value => {const type=configuration?.businessTypes.find(item=>item.code===value);update('businessInfo',null,{...data.businessInfo,businessType:value,foodBusiness:type?.foodBusiness||false});}} required>
        <option value="">Select business type</option>{configuration?.businessTypes.map(type=><option key={type.code} value={type.code}>{type.label}</option>)}
      </Select>
      <Check checked={data.businessInfo.foodBusiness} disabled={configuration?.businessTypes.find(type=>type.code===data.businessInfo.businessType)?.foodBusiness} onChange={value=>update('businessInfo','foodBusiness',value)}>This business handles food</Check>
    </Card>
    <Card title="Owner details" description="Dluto will use these details for business communications and updates"><div className="two-columns"><Field label="Full name" required value={contacts.ownerName} onChange={value => update('contactDetails','ownerName',value)}/><div className="verified-field"><Field label="Email address" type="email" required value={contacts.ownerEmail} onChange={value => update('contactDetails','ownerEmail',value)}/><CheckAction state={checks.ownerEmail} changed={changed('contactDetails','ownerEmail')} busy={busy} onClick={() => onContact('ownerEmail')}/></div></div><div className="field-action"><div className="phone-field"><span className="country">🇮🇳 +91</span><Field label="Phone number" required value={contacts.ownerPhone.number} onChange={value => phone('ownerPhone',value)} inputMode="tel" maxLength={13}/></div><CheckAction state={checks.ownerPhone} changed={changed('contactDetails','ownerPhone')} busy={busy} onClick={() => onContact('ownerPhone')}/></div><Check checked={contacts.ownerPhone.whatsappOptedIn} onChange={value => update('contactDetails','ownerPhone',{...contacts.ownerPhone,whatsappOptedIn:value})}>Get business updates via WhatsApp</Check><div className="section-divider"/><h3>Business’s primary contact number</h3><p className="section-description">Customers, delivery partners and Dluto may call on this number for order support.</p><Check checked={contacts.primarySameAsOwner} onChange={value => update('contactDetails','primarySameAsOwner',value)}>Same as owner mobile number</Check>{!contacts.primarySameAsOwner && <div className="field-action"><div className="phone-field"><span className="country">🇮🇳 +91</span><Field label="Primary phone number" required value={contacts.primaryPhone.number} onChange={value => phone('primaryPhone',value)} inputMode="tel" maxLength={13}/></div><CheckAction state={checks.primaryPhone} changed={changed('contactDetails','primaryPhone')} busy={busy} onClick={() => onContact('primaryPhone')}/></div>}</Card>
    <Card title="Shop location and address" description="Tell us exactly where your orders will be picked up"><Notice>Enter the actual shop pickup coordinates, or use your current location while you are at the shop.</Notice><Button secondary onClick={locate}>Use my current location</Button>{locationError && <p className="inline-error">{locationError}</p>}<div className="coordinate-heading"><Icon name="pin" size={18}/><strong>Enter the exact coordinates</strong></div><div className="two-columns"><Field label="Latitude" type="number" value={location.latitude} onChange={value => update('locationInfo','latitude',value === '' ? null : Number(value))} step="any" min="-90" max="90" required/><Field label="Longitude" type="number" value={location.longitude} onChange={value => update('locationInfo','longitude',value === '' ? null : Number(value))} step="any" min="-180" max="180" required/></div><p className="fine-print left">Check the coordinates and pickup address carefully. Your current location may differ from your shop location.</p><div className="section-divider"/><h3>Add more address details</h3><div className="two-columns"><Field label="Shop no. / building no." value={location.building} onChange={value => update('locationInfo','building',value)}/><Field label="Floor / tower" value={location.floor} onChange={value => update('locationInfo','floor',value)}/><Field label="Area / Sector / Locality" value={location.area} onChange={value => update('locationInfo','area',value)} required/><Field label="City" value={location.city} onChange={value => update('locationInfo','city',value)} required/></div><Field label="Full pickup address" value={location.address} onChange={value => update('locationInfo','address',value)} required/><Field label="Landmark (optional)" value={location.landmark} onChange={value => update('locationInfo','landmark',value)}/>{data.businessInfo.foodBusiness && <Notice>Use the address shown on your food-business documents.</Notice>}</Card>
  </>;
}
export function ShopStep({data,snapshot,update,busy,onUpload}) {
  const file=id=>snapshot.files.find(value=>value.fileId===id);
  const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  function hours(day, value) { update('operationalHoursSection',day,value); }
  function slot(day,index,key,value) { const next = clone(data.operationalHoursSection[day]); next.slots[index][key] = value; hours(day,next); }
  function toggleDay(day, open) { const old = data.operationalHoursSection[day]; hours(day,{open,slots:open ? old.slots.length ? old.slots : [{startTime:'09:00',endTime:'18:00'}] : []}); }
  function copy(day) { const next = clone(data.operationalHoursSection); days.forEach(value => { if (next[value].open) next[value].slots = clone(next[day].slots); }); update('operationalHoursSection',null,next); }
  return <>
    <Notice>Menus, product catalogs, cuisines and POS setup are managed after registration. They will not block this application.</Notice>
    <Card title="Shop image" description="Upload a clear photo of your shop or storefront">
      <Upload purpose="SHOP_IMAGE" title="Upload your shop image" hint="JPEG or PNG · up to 5 MB" accept="image/jpeg,image/png" resId={snapshot.resId} files={[file(data.shopImage.fileId)].filter(Boolean)} onUpload={onUpload} busy={busy}/>
    </Card>
    <Card title="Shop opening hours" description="Choose the days and hours when your shop operates"><h3>Mark open days</h3><p className="section-description">Don’t forget to uncheck your off-day.</p><div className="day-checkboxes">{days.map(day => <Check key={day} checked={data.operationalHoursSection[day].open} onChange={value => toggleDay(day,value)}>{day.slice(0,3)}</Check>)}</div><div className="section-divider"/><h3>Day-wise timings</h3>{days.filter(day => data.operationalHoursSection[day].open).map(day => <div className="day-hours" key={day}><div className="day-hours-title"><strong>{day}</strong><button className="text-button" onClick={() => copy(day)}><Icon name="copy" size={14}/>Copy to all open days</button></div>{data.operationalHoursSection[day].slots.map((value,index) => <div className="time-slot" key={index}><Field label="Open time" type="time" value={value.startTime} onChange={value => slot(day,index,'startTime',value)}/><span>to</span><Field label="Close time" type="time" value={value.endTime} onChange={value => slot(day,index,'endTime',value)}/>{data.operationalHoursSection[day].slots.length > 1 && <button className="icon-button" aria-label={`Remove ${day} time slot ${index + 1}`} onClick={() => hours(day,{...data.operationalHoursSection[day],slots:data.operationalHoursSection[day].slots.filter((_,i) => i !== index)})}><Icon name="close" size={16}/></button>}</div>)}{data.operationalHoursSection[day].slots.length < 3 && <button className="text-button" onClick={() => hours(day,{...data.operationalHoursSection[day],slots:[...data.operationalHoursSection[day].slots,{startTime:'18:00',endTime:'22:00'}]})}><Icon name="plus" size={15}/>Add more time slots</button>}</div>)}</Card>
  </>;
}
export function DocumentsStep({data, snapshot, update, busy, onUpload, onGuidelines, bankConfirmation, setBankConfirmation}) {
  const file = id => snapshot.files.find(value => value.fileId === id);
  const attachments = id => [file(id)].filter(Boolean);
  return <>
    <Notice>Upload each required document before submitting. Every upload is saved privately in S3. Documents are reviewed after submission.</Notice>
    <Card title="PAN details" description="Enter the details of the person or company that legally operates the business">
      <div className="two-columns">
        <Field label="PAN number" value={data.pan.panNumber} onChange={value => update('pan','panNumber',value.toUpperCase())} maxLength={10} required/>
        <Field label="Full name as per PAN" value={data.pan.fullName} onChange={value => update('pan','fullName',value)} required/>
      </div>
      <Field label="Full address of your registered business" value={data.pan.registeredAddress} onChange={value => update('pan','registeredAddress',value)} required/>
      <div className="two-columns document-uploads">
        <Upload purpose="PAN_FRONT" title="Upload PAN front image (required)" hint="JPG or PNG · up to 5 MB" accept="image/jpeg,image/png" files={attachments(data.pan.frontFileId)} resId={snapshot.resId} onUpload={onUpload} busy={busy}/>
        <Upload purpose="PAN_BACK" title="Upload PAN back image (required)" hint="JPG or PNG · up to 5 MB" accept="image/jpeg,image/png" files={attachments(data.pan.backFileId)} resId={snapshot.resId} onUpload={onUpload} busy={busy}/>
      </div>
      {data.pan.fileId && <p className="fine-print left">A PAN document from the earlier registration format is retained. New submissions require separate front and back images.</p>}
    </Card>
    <Card title="GST details" description="If applicable — these should be linked to the PAN provided above">
      <h3>Are you GST registered?</h3>
      <div className="radio-row">{[true,false].map(value => <label className="radio-label" key={String(value)}><input type="radio" name="gst" checked={data.gst.registered === value} onChange={() => update('gst',null,value ? {...data.gst,registered:true} : {registered:false,gstNumber:'',gstDealerType:'',fileId:null})}/>{value ? 'Yes' : 'No'}</label>)}</div>
      {data.gst.registered === true && <>
        <Field label="GST number" value={data.gst.gstNumber} onChange={value => update('gst','gstNumber',value.toUpperCase())} maxLength={15} required/>
        <Select label="Dealer type" value={data.gst.gstDealerType} onChange={value => update('gst','gstDealerType',value)} required><option value="">Select dealer type</option><option value="REGULAR">Regular</option><option value="COMPOSITION">Composition</option></Select>
        <Upload purpose="GST" title="Upload GST certificate PDF (required)" hint="PDF only · up to 5 MB" accept="application/pdf" files={attachments(data.gst.fileId)} resId={snapshot.resId} onUpload={onUpload} busy={busy}/>
      </>}
    </Card>
    {snapshot.requirements?.foodBusiness && <Card title="FSSAI details" description="Add your food safety licence details" action={<Guidelines onClick={() => onGuidelines('fssai')}/>}>
      <div className="two-columns"><Field label="FSSAI number" value={data.fssai.fssaiNumber} onChange={value => update('fssai','fssaiNumber',value)} maxLength={14} inputMode="numeric" required/><Field label="Expiry date" type="date" value={data.fssai.expiryDate} onChange={value => update('fssai','expiryDate',value || null)} required/></div>
      <Upload purpose="FSSAI" title="Upload FSSAI licence PDF (required)" hint="PDF only · up to 5 MB" accept="application/pdf" files={attachments(data.fssai.fileId)} resId={snapshot.resId} onUpload={onUpload} busy={busy}/>
    </Card>}
    <Card title="Bank account details" description="Add account details and a cancelled cheque or bank-proof PDF">
      <div className="two-columns"><Field label="Bank account number" type="password" value={data.bank.accountNumber} onChange={value => update('bank','accountNumber',value)} autoComplete="off" inputMode="numeric" required/><Field label="Re-enter bank account number" value={bankConfirmation} onChange={setBankConfirmation} autoComplete="off" inputMode="numeric" required/></div>
      {bankConfirmation && bankConfirmation !== data.bank.accountNumber && <p className="inline-error">Account numbers do not match.</p>}
      <div className="two-columns"><Field label="IFSC code" value={data.bank.ifscCode} onChange={value => update('bank','ifscCode',value.toUpperCase())} maxLength={11} required/><Select label="Account type" value={data.bank.accountType} onChange={value => update('bank','accountType',value || null)} required><option value="">Select account type</option><option value="SAVINGS">Savings</option><option value="CURRENT">Current</option></Select></div>
      <Upload purpose="CANCELLED_CHEQUE" title="Upload bank proof PDF (required)" hint="Cancelled cheque or bank proof · PDF only · up to 5 MB" accept="application/pdf" files={attachments(data.bank.cancelledChequeFileId)} resId={snapshot.resId} onUpload={onUpload} busy={busy}/>
    </Card>
  </>;
}
