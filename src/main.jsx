import React, {useCallback, useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {api, deviceId, requestKey, session, storeSession} from './api';
import {Brand, Button, Card, Check, ErrorBanner, Field, Icon, Modal, Notice, Upload, Verified, PrivateFile, clone} from './ui';
import {InformationStep, ShopStep, DocumentsStep} from './steps';
import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/500.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import './styles.css';
import Workspace from './workspace/Workspace';
import {allowNavigation} from './workspace/navigation';

const TITLES = ['Business information', 'Shop details', 'Business documents'];
const EMOJI = ['🍽️', '📋', '📁', '📝'];
function readRoute() { const value = new URLSearchParams(location.search); return {view: value.get('view'), shopId: value.get('shop'), itemId: value.get('item'), itemStep: value.get('itemStep'), id: value.get('application'), step: value.get('step') === 'done' ? 'done' : Number(value.get('step') || 1)}; }
function App() {
  const previousUrl = useRef(location.href);
  const [route, setRoute] = useState(readRoute), [account, setAccount] = useState(session), [configuration, setConfiguration] = useState(null);
  const [login, setLogin] = useState(false), [listing, setListing] = useState(false), [activity, setActivity] = useState(false), [events, setEvents] = useState([]);
  const [error, setError] = useState(null), [creating, setCreating] = useState(false);
  useEffect(() => {
    api.configuration().then(setConfiguration).catch(setError);
    const pop = () => { if (!allowNavigation()) { history.pushState({}, '', previousUrl.current); return; } previousUrl.current = location.href; setRoute(readRoute()); }, auth = () => setAccount(session());
    const log = e => setEvents(old => [e.detail, ...old].slice(0, 40));
    window.addEventListener('popstate', pop); window.addEventListener('merchant-session', auth); window.addEventListener('merchant-api', log);
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('merchant-session', auth); window.removeEventListener('merchant-api', log); };
  }, []);
  const navigate = useCallback((id, step = 1) => {
    if (!allowNavigation()) return false;
    history.pushState({}, '', id ? `/?application=${id}&step=${step}` : '/'); setRoute(readRoute()); window.scrollTo({top: 0, behavior: 'instant'}); setListing(false); previousUrl.current = location.href; return true;
  }, []);
  const navigateWorkspace = useCallback((view='shops', shopId, itemId, itemStep) => {
    if (!allowNavigation()) return false;
    const query=new URLSearchParams({view});if(shopId)query.set('shop',shopId);if(itemId)query.set('item',itemId);if(itemStep)query.set('itemStep',itemStep);
    history.pushState({},'',`/?${query}`);setRoute(readRoute());setListing(false);previousUrl.current=location.href;window.scrollTo(0,0);return true;
  }, []);
  async function start() {
    if (!navigate(null)) return;
    if (!account) { setLogin(true); return; }
    setCreating(true); setError(null);
    let key = sessionStorage.getItem('merchant-pending-create'); if (!key) { key = requestKey(); sessionStorage.setItem('merchant-pending-create', key); }
    try { const value = await api.create(key); sessionStorage.removeItem('merchant-pending-create'); navigate(value.resId, 1); }
    catch (error) { setError(error); } finally { setCreating(false); }
  }
  function signedIn() { setLogin(false); if(route.id || route.view) return; if(configuration?.shopManagementEnabled) navigateWorkspace(); else setListing(true); }
  const home = () => navigate(null);
  return <><header className={`site-header${route.view && account && configuration?.shopManagementEnabled ? " site-header-portal" : ""}`}><div className="header-inner"><button className="brand-button" onClick={home} aria-label="Dluto home"><Brand/></button><div className="header-actions">{account && configuration?.shopManagementEnabled && !route.view && <Button secondary onClick={()=>navigateWorkspace()}>Shop workspace</Button>}{new URLSearchParams(window.location.search).has("inspect") && <button className="api-button" onClick={() => setActivity(true)}><Icon name="code" size={17}/><span>API activity</span></button>}{account ? <button className="account-button" onClick={() => { if (home()) storeSession(null); }} title="Sign out"><span className="avatar">{account.user?.phoneNumber?.slice(-2) || 'M'}</span><Icon name="logout" size={17}/></button> : <button className="text-button" onClick={() => setLogin(true)}>Log in</button>}</div></div></header>
    {route.view && account && configuration?.shopManagementEnabled ? <><ErrorBanner error={error}/><Workspace key={account.user?.userId || "signed-in-workspace"} route={route} navigate={navigateWorkspace} onApplications={()=>setListing(true)} onStart={start} creating={creating}/></> : route.id && account ? route.step === 'done' ? <Completion id={route.id} onDocuments={() => navigate(route.id,3)} onBack={() => { home(); setListing(true); }}/>
      : <Editor key={`${route.id}-${route.step}`} id={route.id} step={route.step} configuration={configuration} navigate={navigate} onExit={() => { home(); setListing(true); }}/>
      : <Landing start={start} busy={creating} showApplications={() => account ? setListing(true) : setLogin(true)} error={error}/>}
    {(route.id || route.view) && !account && <div className="session-prompt"><Notice>Sign in to resume your saved application.</Notice><Button onClick={() => setLogin(true)}>Sign in and continue</Button></div>}
    {login && <Login configuration={configuration} onClose={() => setLogin(false)} onSuccess={signedIn}/>}
    {listing && account && <Applications onClose={() => setListing(false)} onStart={start} busy={creating} onOpen={navigate} onShop={id=>navigateWorkspace("shops",id)}/>}
    {activity && <Activity events={events} onClose={() => setActivity(false)}/>}
  </>;
}
function Landing({start, busy, showApplications, error}) {
  const [faq, setFaq] = useState(-1);
  const questions = [['What do I need to register my business?', 'Keep your business details, a shop image, PAN and bank account details ready. Food-business documents and GST details are requested when applicable. Menus and catalogs are added separately.'], ['Can I finish my application later?', 'Yes. Save your progress and return to your existing application whenever you are ready.'], ['What happens after I submit my documents?', 'Your application enters manual review. You can track its status and respond if more information is needed.']];
  return <main><section className="hero"><div className="hero-food" aria-hidden="true"><div className="plate plate-one"><div className="curry"><i/><i/><i/><i/><i/><i/></div></div><div className="plate plate-two"><div className="rice">✦</div></div><div className="hero-leaf leaf-one"/><div className="hero-leaf leaf-two"/><div className="spice-bowl"/></div><div className="hero-content"><span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span><h1>Partner with Dluto<br/>and grow your business</h1><p>Bring your shop to the neighbourhood.<br/>We’ll help you take it further.</p><div className="hero-buttons"><Button onClick={start} loading={busy}>Register your business <Icon name="arrow"/></Button><Button secondary onClick={showApplications}>View existing applications</Button></div></div></section>
    <section className="get-started"><div><span className="eyebrow blue">LET’S GET YOU READY</span><h2>Get started. It only takes<br/>a few simple steps.</h2><p>Keep these documents and details handy<br/>for a smooth registration.</p><div className="ready-list">{['PAN details','Applicable business licences','Shop image','Bank account details'].map(item => <span key={item}><span className="green-check"><Icon name="check" size={13}/></span>{item}</span>)}</div></div><div className="start-visual"><div className="small-restaurant"><span>🍲</span><strong>Your business,<br/>a little closer to everyone.</strong><div className="visual-tags"><span>Local favourites</span><span>More possibilities</span></div></div><span className="floating-badge"><Icon name="shield" size={19}/>Made for your business</span></div></section>
    {error && <div className="landing-error"><ErrorBanner error={error}/></div>}
    <section className="benefits"><span className="eyebrow blue">GROW WITH US</span><h2>A new way to reach your neighbourhood</h2><div className="benefit-grid">{[['🍽️','Reach new customers','Make your business discoverable to people nearby.'],['🛵','Doorstep convenience','Register your shop and opening hours.'],['🤝','One place to get started','Manage your information, shop details and documents together.']].map(([icon,title,text]) => <article key={title}><span>{icon}</span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
    <section className="faq"><h2>Frequently asked questions</h2>{questions.map(([question,answer],i) => <div key={question}><button onClick={() => setFaq(faq === i ? -1 : i)} aria-expanded={faq === i}>{question}<Icon name={faq === i ? 'close' : 'plus'} size={18}/></button>{faq === i && <p>{answer}</p>}</div>)}</section><footer className="site-footer"><Brand/><p>Business registration · Built for Dluto</p><span>© {new Date().getFullYear()} Dluto</span></footer></main>;
}
function Login({configuration, onClose, onSuccess}) {
  const [phone, setPhone] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(null), [cooldown, setCooldown] = useState(0);
  useEffect(() => { if (!cooldown) return; const timer = setTimeout(() => setCooldown(cooldown - 1), 1000); return () => clearTimeout(timer); }, [cooldown]);
  async function run(action) { setBusy(true); setError(null); try { await action(); } catch (error) { setError(error); } finally { setBusy(false); } }
  async function send() { const value = await api.sendOtp(phone); setSent(true); setCooldown(value.cooldownSeconds || 30); }
  return <Modal title={sent ? 'Enter verification code' : 'Welcome to Dluto'} onClose={onClose}><p className="modal-description">{sent ? `Enter the six-digit code sent to +91 ${phone}.` : 'Sign in to start or continue your business application.'}</p><ErrorBanner error={error}/><form onSubmit={e => { e.preventDefault(); run(sent ? async () => { await api.verifyOtp(phone,code); onSuccess(); } : send); }}><Field label="Mobile number" value={phone} onChange={setPhone} placeholder="10-digit mobile number" inputMode="tel" maxLength={10} disabled={sent} required/>{sent && <Field label="Verification code" value={code} onChange={setCode} inputMode="numeric" autoComplete="one-time-code" maxLength={6} required/>}<Button type="submit" className="full-width" loading={busy}>{sent ? 'Verify and continue' : 'Continue'}<Icon name="arrow" size={18}/></Button></form>{sent && <div className="login-links"><button className="text-button" onClick={() => { setSent(false); setCode(''); }}>Change number</button><button className="text-button" disabled={busy || cooldown > 0} onClick={() => run(send)}>{cooldown ? `Resend in ${cooldown}s` : 'Resend code'}</button></div>}</Modal>;
}
function Applications({onClose, onStart, busy, onOpen, onShop}) {
  const [data, setData] = useState(null), [query, setQuery] = useState(''), [status, setStatus] = useState(''), [error, setError] = useState(null), [expanded, setExpanded] = useState({}), [page, setPage] = useState(0);
  useEffect(() => { let active = true; const timer = setTimeout(() => api.list(query,status,page).then(value => { if (active) { setData(value); setError(null); } }).catch(error => active && setError(error)), 220); return () => { active = false; clearTimeout(timer); }; }, [query,status,page]);
  function open(app, step) { const next = step || app.steps.find(value => value.status !== 'SUBMITTED')?.stepId; onOpen(app.resId,next || 'done'); }
  return <div className="drawer-backdrop"><aside className="applications-drawer" role="dialog" aria-modal="true" aria-label="Your business applications"><div className="drawer-title"><h2>Your business applications</h2><button className="icon-button" onClick={onClose} aria-label="Close applications"><Icon name="close"/></button></div><div className="application-tabs"><button className="active">Active requests ({data?.activeRequestsCount ?? '…'})</button></div><div className="drawer-content"><div className="list-search"><Icon name="search"/><input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} placeholder="Search Application ID/Name" aria-label="Search Application ID or name"/><select aria-label="Filter application status" value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}><option value="">All statuses</option><option value="IN_PROGRESS">In progress</option><option value="SUBMITTED_PENDING_REVIEW">Pending review</option><option value="APPROVED">Approved</option><option value="CHANGES_REQUESTED">Changes requested</option></select></div><ErrorBanner error={error}/>{!data && !error && <div className="loading"><span className="spinner"/>Loading applications…</div>}{data?.restaurants.length === 0 && <div className="empty-state"><span>🍽️</span><h3>{query || status ? 'No matching applications' : 'Your business journey starts here'}</h3><p>{query || status ? 'Try a different name or status.' : 'Start your first registration. Your progress will be saved.'}</p></div>}{data?.restaurants.map(app => <article className="application-card" key={app.resId}><div className="restaurant-heading"><div><h3>{app.name || 'Your new business'}</h3><small>Application ID: {app.resId}</small></div><span className="kitchen-tag">{app.businessType?.replaceAll('_',' ')}</span></div><p className="restaurant-address">{app.resAddress || 'Add your shop address'}</p><span className={`status-tag ${app.status === 'SUBMITTED_PENDING_REVIEW' ? 'success' : ''}`}>{({SUBMITTED_PENDING_REVIEW:'Pending review',APPROVED:'Approved',CHANGES_REQUESTED:'Changes requested',IN_PROGRESS:'In progress'})[app.status] || app.status}</span><div className="mini-timeline">{app.steps.slice(0,expanded[app.resId] ? 3 : 2).map((step,i) => <div key={step.stepId}><span className={`step-icon ${step.status === 'SUBMITTED' ? 'done' : ''}`}>{EMOJI[i]}</span><div><strong>{step.title}</strong>{step.isEditAllowed ? <button className="text-button" onClick={() => open(app,step.stepId)}>{step.status === 'SUBMITTED' ? 'Edit details' : 'Continue'} <Icon name="chevron" size={13}/></button> : <small>Complete the previous step</small>}</div></div>)}</div><button className="text-button view-more" onClick={() => setExpanded({...expanded,[app.resId]:!expanded[app.resId]})}>{expanded[app.resId] ? 'View less' : 'View more'}<span>{expanded[app.resId] ? '⌃' : '⌄'}</span></button><div className="application-continue">{app.shopId && <Button secondary onClick={()=>onShop(app.shopId)}>Open shop</Button>}<Button secondary onClick={() => open(app)}>{app.status === 'SUBMITTED_PENDING_REVIEW' ? 'View submission' : 'Continue'}<Icon name="arrow" size={18}/></Button></div></article>)}{data && (page > 0 || !data.paginationComplete) && <div className="pagination"><Button subtle disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page + 1}</span><Button subtle disabled={data.paginationComplete} onClick={() => setPage(page + 1)}>Next</Button></div>}</div><div className="drawer-bottom"><Button className="full-width" onClick={onStart} loading={busy}>Start new registration <Icon name="plus" size={18}/></Button></div></aside></div>;
}
function Editor({id, step, configuration, navigate, onExit}) {
  const [snapshot, setSnapshot] = useState(null), [data, setData] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState(null), [saved, setSaved] = useState(false);
  const [guidelines, setGuidelines] = useState(null), [challenge, setChallenge] = useState(null), [code, setCode] = useState('');
  const snapshotRef = useRef(null), dataRef = useRef(null), savedRef = useRef(''), submitKey = useRef(requestKey());
  const [bankConfirmation, setBankConfirmation] = useState('');
  function accept(value) { if (snapshotRef.current && value.version < snapshotRef.current.version) return; snapshotRef.current = value; setSnapshot(value); if (value.data) { dataRef.current = clone(value.data); setData(clone(value.data)); savedRef.current = JSON.stringify(value.data); if (value.data.bank) setBankConfirmation(value.data.bank.accountNumber); } }
  useEffect(() => { let active = true; api.step(id,step).then(value => active && accept(value)).catch(error => active && setError(error)); return () => { active = false; }; }, [id,step]);
  const dirty = data && JSON.stringify(data) !== savedRef.current;
  useEffect(() => { if (!snapshot || !Object.values(snapshot.verifications || {}).some(value => value.status === 'PENDING') && !snapshot.files?.some(value=>value.status==='PENDING_SCAN')) return;
    let active = true;
    const timer = setInterval(async () => { try { const value = await api.step(id,step); if (active && value.version >= snapshotRef.current.version) { snapshotRef.current = value; setSnapshot(value); } } catch (error) { if (active) setError(error); } }, 1400);
    return () => { active = false; clearInterval(timer); };
  }, [id,step,snapshot?.verifications,snapshot?.files]);
  useEffect(() => { if (!dirty) return; const prevent = event => { event.preventDefault(); event.returnValue = ''; }; window.addEventListener('beforeunload',prevent); return () => window.removeEventListener('beforeunload',prevent); }, [dirty]);
  function update(section, field, value) { const next = clone(dataRef.current); if (field === null) next[section] = value; else next[section][field] = value;
    if (section === 'contactDetails' && next.contactDetails.primarySameAsOwner) next.contactDetails.primaryPhone = clone(next.contactDetails.ownerPhone);
    dataRef.current = next; setData(next); setSaved(false); submitKey.current = requestKey(); }
  async function save(next = dataRef.current, version = snapshotRef.current.version) { const value = await api.save(id,step,version,next); accept(value); setSaved(true); return value; }
  async function run(action) { setBusy(true); setError(null); try { await action(); } catch (error) { setError(error); } finally { setBusy(false); } }
  async function verify(type) { const value = await save(); const checked = await api.verify(id,value.version,type); accept(checked); }
  async function requestContact(field) { const value = await save(); const next = await api.challenge(id,value.version,field); snapshotRef.current = {...snapshotRef.current,version:next.version}; setSnapshot(snapshotRef.current); setChallenge({...next,field}); setCode(''); }
  async function upload(purpose,file) {
    if (file.size > 5_000_000) throw new Error('Choose a file smaller than 5 MB.');
    const before = await save(), known = new Set(before.files.map(value => value.fileId));
    const uploaded = await api.upload(id,purpose,file), asset = uploaded.files.find(value => !known.has(value.fileId));
    if (!asset) throw new Error('Upload finished without file metadata. Please reload.');
    const next = clone(dataRef.current);
    if (purpose === 'SHOP_IMAGE') next.shopImage.fileId = asset.fileId;
    if (purpose === 'PAN') next.pan.fileId = asset.fileId;
    if (purpose === 'PAN_FRONT') next.pan.frontFileId = asset.fileId;
    if (purpose === 'PAN_BACK') next.pan.backFileId = asset.fileId;
    if (purpose === 'GST') next.gst.fileId = asset.fileId;
    if (purpose === 'FSSAI') next.fssai.fileId = asset.fileId;
    if (purpose === 'CANCELLED_CHEQUE') next.bank.cancelledChequeFileId = asset.fileId;
    await save(next,uploaded.version);
  }
  async function next() {
    if(!snapshotRef.current.steps.find(value=>value.stepId===step)?.isEditAllowed){navigate(id,'done');return;}
    if (step === 3 && dataRef.current.bank.accountNumber !== bankConfirmation) throw new Error('Re-enter the same bank account number.');
    const value = await save(); const submitted = await api.submit(id,step,value.version,submitKey.current); accept(submitted); navigate(id,step === 3 ? 'done' : step + 1);
  }
  async function leave(target) { if (snapshotRef.current.steps.find(value=>value.stepId===step)?.isEditAllowed && JSON.stringify(dataRef.current) !== savedRef.current) await save(); target(); }
  if (!data || !snapshot) return <main className="editor-shell"><div className="loading"><span className="spinner"/>Loading your registration…</div><ErrorBanner error={error}/></main>;
  const common = {data,snapshot,configuration,update,busy,onVerify:type => run(() => verify(type)),onContact:field => run(() => requestContact(field)),onGuidelines:setGuidelines,onUpload:(purpose,file) => run(() => upload(purpose,file)),bankConfirmation,setBankConfirmation};
  return <><main className="editor-shell"><aside className="registration-sidebar"><button className="back-link" onClick={() => run(() => leave(onExit))}><Icon name="back" size={16}/>All applications</button><section className="stepper"><h2>Complete your registration</h2><div className="stepper-list">{snapshot.steps.map((value,i) => <div key={value.stepId} className={`stepper-item ${step === value.stepId ? 'current' : ''}`}><span className={`step-icon ${value.status === 'SUBMITTED' ? 'done' : ''}`}>{EMOJI[i]}</span><div><strong>{value.title}</strong>{value.stepId === 3 && <p>PAN, bank and applicable business documents</p>}{value.isEditAllowed ? <button className="text-button" disabled={busy || step === value.stepId} onClick={() => run(() => leave(() => navigate(id,value.stepId)))}>{value.status === 'SUBMITTED' ? 'Edit details' : value.stepId === step ? 'In progress' : 'Continue'}<Icon name="chevron" size={13}/></button> : <small>{snapshot.status==='SUBMITTED_PENDING_REVIEW'?'Awaiting review':snapshot.status==='APPROVED'?'Approved':'Complete the previous step'}</small>}</div></div>)}</div></section><button className="documents-link" onClick={() => setGuidelines('documents')}><Icon name="document"/>Documents required for registration<Icon name="chevron" size={17}/></button><div className="restaurant-id">Application ID: <strong>{id}</strong></div><div className="sidebar-note"><Icon name="shield" size={20}/><p>Your progress stays with you.<br/>Save now and continue later.</p></div></aside><div className="registration-main"><div className="page-heading"><span className="eyebrow blue">STEP {step} OF 3</span><h1>{TITLES[step - 1] || 'Registration'}</h1><p>{['Tell us about your business and where to find you.','Add a shop photo and your opening hours.','Add the details needed to complete your application.'][step - 1]}</p></div>{snapshot.review?.status==='CHANGES_REQUESTED' && ['CHANGES_REQUESTED','IN_PROGRESS'].includes(snapshot.status) && <Notice><strong>Changes requested:</strong> {snapshot.review.reason}</Notice>}<ErrorBanner error={error} onReload={() => run(async () => accept(await api.step(id,step)))}/><fieldset disabled={busy || !snapshot.steps.find(value=>value.stepId===step)?.isEditAllowed}>{step === 1 && <InformationStep {...common}/>} {step === 2 && <ShopStep {...common}/>} {step === 3 && <DocumentsStep {...common}/>}</fieldset>{!snapshot.steps.find(value=>value.stepId===step)?.isEditAllowed && step===3 && <Card title="Submitted files" description="This application is read-only while awaiting review. Download the documents already submitted.">{snapshot.files.filter(file=>[data.pan.frontFileId,data.pan.backFileId,data.pan.fileId,data.gst.fileId,data.fssai.fileId,data.bank.cancelledChequeFileId].includes(file.fileId)).map(file=><div key={file.fileId}><h3>{file.purpose.replaceAll('_',' ')}</h3><PrivateFile resId={id} file={file}/></div>)}</Card>}<div className="privacy-note"><Icon name="lock" size={15}/>Your documents are private and available to authorized reviewers.</div></div></main><div className="action-bar"><div><span className={dirty ? 'unsaved' : 'save-status'}><span/>{dirty ? 'Unsaved changes' : saved ? 'All changes saved' : 'Your progress is saved'}</span><div><Button secondary disabled={busy} onClick={() => run(async () => { if(snapshotRef.current.steps.find(value=>value.stepId===step)?.isEditAllowed)await save(); onExit(); })}>Save & exit</Button><Button loading={busy} onClick={() => run(next)}>{!snapshot.steps.find(value=>value.stepId===step)?.isEditAllowed ? 'View submission' : step === 3 ? 'Submit registration' : 'Next'}<Icon name="arrow" size={19}/></Button></div></div></div>
    {guidelines && <Modal title={guidelines === 'documents' ? 'Documents required for registration' : guidelines === 'name' ? 'Business name guidelines' : 'Upload guidelines'} onClose={() => setGuidelines(null)}><div className="guidelines">{(guidelines === 'name' ? ['Use your original business or brand name.','Use proper capitalisation and check the spelling.','Avoid addresses unless they are part of your brand name.','Use a business name rather than only a personal name.'] : guidelines === 'documents' ? ['PAN: number, holder name, registered business address and document.','GST: registration details, if applicable.','Food businesses: FSSAI number, expiry date and licence document.','Bank: account number, IFSC and account type.'] : ['Upload a clear, readable image or document.','Make sure all corners and details are visible.','Choose the correct file for this field.','Each file must be smaller than 5 MB.']).map(value => <p key={value}><Icon name="check" size={18}/>{value}</p>)}</div><Button className="full-width" onClick={() => setGuidelines(null)}>Understood</Button></Modal>}
    {challenge && <Modal title="Verify your contact" onClose={() => setChallenge(null)}><p className="modal-description">Enter the code sent to {challenge.maskedDestination}.</p><ErrorBanner error={error}/><form onSubmit={e => { e.preventDefault(); run(async () => { const value = await api.confirm(id,challenge.challengeId,code); accept(value); setChallenge(null); }); }}><Field label="Verification code" value={code} onChange={setCode} maxLength={6} inputMode="numeric" autoComplete="one-time-code" required/><Button type="submit" className="full-width" loading={busy}>Verify contact</Button></form><p className="fine-print">Codes expire after 5 minutes. If you change the contact details, request a new code.</p></Modal>}
  </>;
}
function Completion({id,onBack,onDocuments}) {
  const [value,setValue]=useState(null),[error,setError]=useState(null);
  useEffect(()=>{api.step(id,3).then(setValue).catch(setError);},[id]);
  const submitted=value?.status==='SUBMITTED_PENDING_REVIEW',approved=value?.status==='APPROVED';
  return <main className="completion"><div className="completion-mark"><Icon name="check" size={40}/></div>
    <h1>{approved?'Registration approved':submitted?'Registration submitted':'Your registration'}</h1>
    <ErrorBanner error={error}/><p>{submitted?'Your business information, shop details and documents are awaiting review.':approved?'Your registration has been approved.':'Review your application status from the application list.'}</p>
    {value && <div className="completion-summary">{value.steps.map(step=><div key={step.stepId}><Icon name="check" size={18}/>{step.title}<span>{step.status}</span></div>)}</div>}
    <Notice>Menus and product catalogs are set up separately after registration. Submitting an application does not activate your shop.</Notice>
    <Button secondary onClick={onDocuments}>View submitted documents</Button><Button onClick={onBack}>View my applications<Icon name="arrow"/></Button><small>Application ID: {id}</small></main>;
}
function Activity({events,onClose}) {
  return <Modal title="API activity" onClose={onClose} wide><p className="modal-description">Requests made by this page. Tokens and request bodies are not displayed.</p><div className="activity-list">{events.length ? events.map(event => <div key={event.id}><span className={`method ${event.method.toLowerCase()}`}>{event.method}</span><code>{event.path}</code><span className={event.status > 0 && event.status < 400 ? 'http-ok' : 'http-error'}>{event.status || "No response"}</span><small>{event.ms} ms</small></div>) : <p>Navigate through the application to see requests here.</p>}</div></Modal>;
}
const root=createRoot(document.getElementById('root'));root.render(<App/>);
if(import.meta.hot)import.meta.hot.dispose(()=>root.unmount());
