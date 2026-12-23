import React, { useEffect, useState } from "react";
import { Button, Card, Notice } from "../ui";
import { itemApi } from "./itemsApi";
import { useItemAction } from "./itemAction";
import ItemActionStatus from "./ItemActionStatus";
import { canRequestAnotherCheck, photoGuidance, photoStatusLabel } from "./photoStatus";

export default function ItemPhotos({ storeId, draft, configuration, editable, onAccepted }) {
  const action = useItemAction(onAccepted), photos = draft.gallery?.photos || [], limits = configuration.limits;
  const [pollError, setPollError] = useState(null);
  useEffect(() => {
    if (!draft.processingPending || action.locked) return;
    let active = true, reading = false;
    const timer = setInterval(async () => {
      if (reading || action.isActive()) return;
      reading = true;
      try {
        const current = await itemApi.read(storeId, draft.id);
        if (active && !action.isActive()) {
          if (current.version !== draft.version) onAccepted(current);
          else setPollError(null);
        }
      } catch (error) { if (active) setPollError(error); }
      finally { reading = false; }
    }, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [storeId, draft, action.locked, onAccepted]);

  function upload(file) {
    if (!file || action.locked) return;
    if (!["image/jpeg", "image/png"].includes(file.type) || file.size < 1 || file.size > limits.maxPhotoBytes) {
      action.setError(new Error(`Choose a JPEG or PNG up to ${limits.maxPhotoBytes / 1000000} MB.`)); return;
    }
    action.run(key => itemApi.uploadPhoto(storeId, draft.id, draft.version, file, key));
  }
  function order(ids, coverPhotoId = draft.gallery.coverPhotoId) {
    const body = { expectedVersion: draft.version, orderedPhotoIds: ids, coverPhotoId };
    action.run(key => itemApi.orderPhotos(storeId, draft.id, body, key));
  }
  function move(index, offset) {
    const ids = photos.map(photo => photo.id);
    [ids[index], ids[index + offset]] = [ids[index + offset], ids[index]];
    order(ids);
  }
  return <Card title="Item photos" description="Add, reorder or remove photos and choose which one customers see first."
    action={<span className="portal-chip portal-chip-neutral">{photos.length} of {limits.maxPhotos} photos</span>}>
    <ItemActionStatus action={action}/>
    <Notice>Use clear JPEG or PNG photos, up to {limits.maxPhotoBytes / 1000000} MB each. You can add up to {limits.maxPhotos}. The first (cover) photo is the one customers see first.</Notice>
    <details className="form-more"><summary>More about photo rules</summary>
      <p className="form-help">Each side must be {limits.minPhotoEdge}–{limits.maxPhotoEdge} pixels, and at most {limits.maxPhotoPixels / 1000000} megapixels in total. Your original files stay private, and location and camera details are removed from the photos customers see.</p></details>
    {draft.processingPending && <p role="status">Your photos are being prepared. You can leave this page; they stay saved.</p>}
    {pollError && <p role="status">We could not check on your photos. Press Refresh to check again.</p>}
    {!photos.length && <p>No photos uploaded.</p>}
    <ol className="item-photo-list">{photos.map((photo, index) => <li key={photo.id}>
      <PhotoPreview storeId={storeId} itemId={draft.id} photo={photo}/>
      <div className="item-photo-info"><strong>{photo.filename}</strong>
        <p>{photo.width} × {photo.height} · {photoStatusLabel(photo)}
          {draft.gallery.coverPhotoId === photo.id && " · Cover photo"}</p>
        {photoGuidance(photo) && <p>{photoGuidance(photo)}</p>}
        {editable && <div className="workspace-actions">
          <Button secondary disabled={action.locked || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${photo.filename} up`}>Move earlier</Button>
          <Button secondary disabled={action.locked || index === photos.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${photo.filename} down`}>Move later</Button>
          {photo.status === "READY" && draft.gallery.coverPhotoId !== photo.id && <Button secondary disabled={action.locked}
            onClick={() => order(photos.map(value => value.id), photo.id)}>Set as cover</Button>}
          {canRequestAnotherCheck(photo) && <Button secondary disabled={action.locked}
            onClick={() => action.run(key => itemApi.retryPhoto(storeId, draft.id, photo.id, { expectedVersion: draft.version }, key))}>Request another check</Button>}
          <Button secondary disabled={action.locked} onClick={() => action.run(key => itemApi.removePhoto(storeId, draft.id,
            photo.id, { expectedVersion: draft.version }, key))}>Remove photo</Button>
        </div>}
      </div>
    </li>)}</ol>
    {editable && <label className={`upload-zone ${action.locked || photos.length >= limits.maxPhotos ? "disabled" : ""}`}>
      <strong>Add photo</strong><span>Choose a JPEG or PNG. You can add more photos after this upload.</span>
      <input type="file" aria-label="Add item photo" accept="image/jpeg,image/png" disabled={action.locked || photos.length >= limits.maxPhotos}
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; upload(file); }}/>
    </label>}
  </Card>;
}

function PhotoPreview({ storeId, itemId, photo }) {
  const [preview, setPreview] = useState(null);
  const scope = `${storeId}:${itemId}:${photo.id}:${photo.status}`;
  useEffect(() => {
    if (photo.status !== "READY") return;
    let active = true, url;
    itemApi.preview(storeId, itemId, photo.id).then(blob => {
      if (!active) return;
      url = URL.createObjectURL(blob); setPreview({ scope, url });
    }).catch(() => { if (active) setPreview(null); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [scope, storeId, itemId, photo.id, photo.status]);
  return preview?.scope === scope ? <img className="item-photo-preview" src={preview.url} alt={photo.filename}/>
    : <div className="item-photo-placeholder">{photo.status === "READY" ? "Preview unavailable" : "Preview after scan"}</div>;
}
