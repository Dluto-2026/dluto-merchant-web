import { errorText } from './errorText';
import React, {useEffect, useState} from 'react';
import {api} from './api';

const paths = {
  close: 'M6 6l12 12M18 6L6 18', arrow: 'M5 12h14m-6-6 6 6-6 6', back: 'M19 12H5m6-6-6 6 6 6',
  check: 'm5 12 4 4L19 6', upload: 'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  search: 'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0', chevron: 'm9 5 7 7-7 7',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  info: 'M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  document: 'M14 2H4v20h16V8Zm0 0v6h6M8 13h8m-8 4h6', clock: 'M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  shield: 'm12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6ZM8 12l3 3 5-6',
  phone: 'M6 2h12v20H6ZM10 18h4', code: 'm8 5-7 7 7 7m8-14 7 7-7 7M14 3l-4 18',
  plus: 'M12 5v14M5 12h14', copy: 'M9 9h12v12H9ZM15 9V3H3v12h6', logout: 'M9 3H3v18h6m6-16 7 7-7 7m7-7H9',
  image: 'M3 3h18v18H3ZM3 17l6-7 5 5 3-3 4 5M17 7h.01', lock: 'M6 10h12v12H6ZM8 10V6a4 4 0 0 1 8 0v4',
};
export function Icon({name = 'info', size = 20, ...rest}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}><path d={paths[name] || paths.info}/></svg>;
}
export function Brand({light = false}) {
  return <div className={`brand ${light ? 'light' : ''}`}><strong>dluto<span>●</span></strong><small>— business partner —</small></div>;
}
export function Button({children, secondary, subtle, loading, className = '', ...props}) {
  return <button className={`button ${secondary ? 'secondary' : ''} ${subtle ? 'subtle' : ''} ${className}`} {...props} disabled={props.disabled || loading}>{loading && <span className="spinner"/>}{children}</button>;
}
export function Modal({title, children, onClose, wide = false}) {
  useEffect(() => {
    const listener = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', listener);
    const before = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', listener); document.body.style.overflow = before; };
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-label={title} className={`modal ${wide ? 'wide' : ''}`}><div className="modal-head"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><Icon name="close"/></button></div>{children}</section></div>;
}
export function Card({title, description, action, children, className = ''}) {
  return <section className={`form-card ${className}`}><div className="card-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div><div className="card-body">{children}</div></section>;
}
export function Field({label, required, value, onChange, type = 'text', disabled, placeholder = '', hint, children, ...rest}) {
  return <label className={`field ${disabled ? 'disabled' : ''}`}><span>{label}{required && <b> *</b>}</span><div className="field-control"><input type={type} value={value ?? ''} onChange={e => onChange?.(e.target.value)} disabled={disabled} placeholder={placeholder} {...rest}/>{children}</div>{hint && <small>{hint}</small>}</label>;
}
export function Check({checked, onChange, children, disabled}) {
  return <label className={`check ${disabled ? 'disabled' : ''}`}><input type="checkbox" checked={!!checked} disabled={disabled} onChange={e => onChange(e.target.checked)}/><span>{children}</span></label>;
}
export function Verified({state, dirty = false}) {
  if (dirty || !state || state.status === 'UNVERIFIED') return null;
  if (state.status === 'PENDING') return <span className="verification pending"><span className="spinner"/>Checking</span>;
  if (state.status === 'FAILED') return <span className="verification failed">Try again</span>;
  return <span className="verification"><Icon name="check" size={16}/>{state.provider === 'LOCAL_SIMULATION' ? 'Checked · local' : 'Verified'}</span>;
}
export function ErrorBanner({error, onReload}) {
  if (!error) return null;
  return <div role="alert" className="error-banner"><Icon name="info"/><div><strong>{errorText(error).title}</strong><p>{errorText(error).detail}</p>{error.status === 409 && onReload && <button className="text-button" onClick={onReload}>Reload the saved version</button>}</div></div>;
}
export function PrivateFile({resId, file, onRemove}) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true, objectUrl;
    if (file?.status==='READY' && file?.contentType?.startsWith('image/')) api.file(resId, file.fileId).then(blob => {
      objectUrl = URL.createObjectURL(blob); if (active) setUrl(objectUrl);
    }).catch(() => {});
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [resId, file?.fileId,file?.status]);
  async function download() {
    try { const blob = await api.file(resId, file.fileId), href = URL.createObjectURL(blob), anchor = document.createElement('a');
      anchor.href = href; anchor.download = file.name || 'document'; anchor.click(); setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch { setUrl(''); }
  }
  return <div className="file-tile">{url ? <img src={url} alt={file.name}/> : <div className="file-symbol"><Icon name="document" size={30}/></div>}<button className="file-name" onClick={download} title="Download file" disabled={file?.status!=="READY"}>{file?.name || 'Uploaded file'}</button>{file?.status!=="READY" && <small>{file?.status?.replaceAll("_"," ")}</small>}{onRemove && <button aria-label={`Remove ${file?.name || 'file'} attachment`} className="remove-file" onClick={onRemove}><Icon name="close" size={14}/></button>}</div>;
}
export function Upload({purpose, title, hint, accept, files = [], resId, onUpload, onRemove, busy}) {
  return <div><label className={`upload-zone ${busy ? 'disabled' : ''}`}><input type="file" accept={accept} disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onUpload(purpose, file); }}/><span className="upload-symbol"><Icon name="upload" size={28}/></span><strong>{title}</strong><span>{hint || 'JPEG, PNG or PDF · up to 5 MB'}</span><small>Choose a file</small></label>{files.length > 0 && <div className="file-list">{files.map(file => <PrivateFile key={file.fileId} resId={resId} file={file} onRemove={onRemove ? () => onRemove(file.fileId) : undefined}/>)}</div>}</div>;
}
export const clone = value => structuredClone(value);
export function Notice({children}) { return <div className="notice"><Icon name="info" size={18}/><span>{children}</span></div>; }
