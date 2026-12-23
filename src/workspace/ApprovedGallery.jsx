import React, { useEffect, useState } from "react";
import { Button, Card, Icon } from "../ui";
import { catalogApi } from "./catalogApi";
import { itemApi } from "./itemsApi";
import { Facts } from "./shared";

export default function ApprovedGallery({ storeId, item, gallery, onManage, editing }) {
  const [selectedId, select] = useState(null);
  const photos = gallery?.photos ?? [];
  const coverId = gallery?.coverPhotoId;
  const photo = photos.find(entry => entry.id === selectedId)
    ?? photos.find(entry => entry.id === coverId) ?? photos[0];
  const cover = photo?.id === coverId;
  const currentIndex = photos.indexOf(photo) + 1;
  const credit = gallery?.photoCredits?.find(entry => entry.photoId === photo?.id)
    ?? (photo?.id === (gallery?.photoCredit?.photoId ?? coverId) ? gallery?.photoCredit : null);

  return <Card title="Approved photos" className="portal-approved-gallery"
    action={<div className="portal-inline-actions">
      <span className="portal-chip portal-chip-neutral">{photos.length} {photos.length === 1 ? "photo" : "photos"}</span>
      {onManage && <Button onClick={onManage} disabled={editing}>Manage photos</Button>}
    </div>}>
    {!photo ? <div className="portal-empty portal-gallery-empty">
      <span><Icon name="image" size={24} /></span>
      <h3>No approved photos</h3>
      <p>Photos appear here after they’re approved and applied to the item.</p>
    </div> : <>
      <div className="portal-gallery-feature">
        <GalleryRendition key={photo.id} storeId={storeId} item={item} photoId={photo.id}
          alt={`${item.name} · ${cover ? "cover photo" : `photo ${currentIndex}`}`} rendition="detail" />
        <div className="portal-gallery-caption">
          <span className={`portal-chip portal-chip-${cover ? "green" : "neutral"}`}>
            {cover ? "Cover photo" : `Photo ${currentIndex} of ${photos.length}`}
          </span>
          <p>{cover ? "First photo shown to customers." : "Shown in the item’s photo gallery."}</p>
          {photo.detail?.width && photo.detail?.height
            ? <p>{photo.detail.width} × {photo.detail.height} pixels</p> : null}
          <PhotoCredit credit={credit} />
        </div>
      </div>
      {photos.length > 1 && <ul className="portal-gallery-strip" aria-label="Approved photos">
        {photos.map((entry, index) => <li key={entry.id}>
          <button type="button" aria-pressed={entry.id === photo.id}
            aria-label={entry.id === coverId ? "Show cover photo" : `Show photo ${index + 1}`}
            onClick={() => select(entry.id)}>
            <GalleryRendition storeId={storeId} item={item} photoId={entry.id} alt="" rendition="thumbnail" />
          </button>
        </li>)}
      </ul>}
      <details className="portal-technical">
        <summary>Photo metadata</summary>
        <Facts values={{ "Photo ID": photo.id, "Source revision": photo.sourceVersion,
          ...(Number.isFinite(photo.detail?.bytes) ? { "Detail image size": `${photo.detail.bytes.toLocaleString("en-IN")} bytes` } : {}),
          ...(photo.thumbnail?.width && photo.thumbnail?.height ? { Thumbnail: `${photo.thumbnail.width} × ${photo.thumbnail.height} px` } : {}),
        }} />
      </details>
    </>}
  </Card>;
}

function PhotoCredit({ credit }) {
  if (!credit?.author) return null;

  const commons = /^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^?#\s]+$/.test(credit.sourceUrl)
    && /^https:\/\/creativecommons\.org\/(?:licenses\/(?:by|by-sa)\/(?:2\.0|3\.0|4\.0)|publicdomain\/(?:zero|mark)\/1\.0)\/$/.test(credit.licenseUrl);
  const pexels = /^https:\/\/www\.pexels\.com\/photo\/[a-z0-9-]+\/$/.test(credit.sourceUrl)
    && credit.licenseUrl === "https://www.pexels.com/license/";
  if (!commons && !pexels) return null;

  return <p>
    Representative dish photo by <a href={credit.sourceUrl} target="_blank" rel="noreferrer">{credit.author}</a>
    {" · "}<a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license ?? "CC BY-SA 4.0"}</a>
    {credit.modified && " · Resized and cropped"}
  </p>;
}

async function loadRendition(storeId, id, status, draftId, photoId, rendition) {
  if (status === "ENABLED" || draftId == null) {
    try {
      return await catalogApi.customerPhoto(storeId, id, photoId, rendition);
    } catch (error) {
      if (error.status !== 404 || draftId == null) throw error;
    }
  }
  return itemApi.preview(storeId, draftId, photoId, rendition);
}

function GalleryRendition({ storeId, item, photoId, alt, rendition }) {
  const [image, setImage] = useState(null);
  const [attempt, retry] = useState(0);
  const draftId = item.contentOnboardingId ?? item.onboardingId;
  const { id, status } = item;
  const detail = rendition === "detail";

  useEffect(() => {
    let active = true;
    let blobUrl;
    setImage(null);
    loadRendition(storeId, id, status, draftId, photoId, rendition)
      .then(blob => {
        if (!active) return;
        blobUrl = URL.createObjectURL(blob);
        setImage({ url: blobUrl });
      })
      .catch(() => { if (active) setImage({ failed: true }); });
    return () => {
      active = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [storeId, id, status, draftId, photoId, rendition, attempt]);

  return <div className={`portal-gallery-rendition portal-gallery-${rendition}`}>
    {image?.url ? <img src={image.url} alt={alt} onError={() => setImage({ failed: true })} />
      : <div className="portal-gallery-placeholder">
        <Icon name="image" size={detail ? 28 : 20} />
        {detail && (image?.failed ? <>
          <p role="status">Photo preview unavailable</p>
          <Button secondary onClick={() => retry(value => value + 1)}>Retry photo</Button>
        </> : <p role="status">Loading photo…</p>)}
      </div>}
  </div>;
}
