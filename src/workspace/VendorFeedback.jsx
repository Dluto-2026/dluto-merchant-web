import React, { useState } from "react";
import { Button, Card, Icon } from "../ui";
import { catalogApi } from "./catalogApi";
import { ItemPager, Resource, useResource } from "./shared";
import { orderTime, vendorCommerce } from "./vendorCommerce";

export default function VendorFeedback({ storeId }) {
  const [page, setPage] = useState(0);
  const [chosen, choose] = useState(null);
  const items = useResource(() => catalogApi.list(storeId, page), `feedback-items:${storeId}:${page}`);
  if (chosen) return <>
    <Button secondary className="portal-panel-retry" onClick={() => choose(null)}><Icon name="back" size={17} /> Back to items</Button>
    <ItemReviews key={chosen.id} storeId={storeId} item={chosen} />
  </>;
  return <Card title="Choose an item">
    <Resource resource={items}>{data => <>
      {data.items.length === 0 && <div className="portal-empty"><h3>No items to review</h3><p>Finalized items will appear here.</p></div>}
      <ul className="portal-activity">
        {data.items.map(item => <li key={item.id} className="portal-activity-row">
          <div><strong>{item.name}</strong>{item.description && <p>{item.description}</p>}</div>
          <Button secondary aria-label={`Reviews for ${item.name}`} onClick={() => choose(item)}>View reviews</Button>
        </li>)}
      </ul>
      {(page > 0 || page + 1 < data.totalPages) && <ItemPager page={page} setPage={setPage} data={data} />}
    </>}</Resource>
  </Card>;
}

function ItemReviews({ storeId, item }) {
  const [cursors, setCursors] = useState([null]);
  const cursor = cursors.at(-1);
  const resource = useResource(() => vendorCommerce.reviews(storeId, item.id, cursor),
    `item-reviews:${storeId}:${item.id}:${cursor}`);
  return <Card title={`Reviews · ${item.name}`}>
    <Resource resource={resource}>{data => <>
      {data.summary.ratingCount ? <p className="portal-key-value">{data.summary.averageStars}<small> / 5 · {data.summary.ratingCount} ratings</small></p>
        : <div className="portal-empty"><span><Icon name="check" size={22} /></span><h3>No published reviews yet</h3>
          <p>Published customer reviews for this item will appear here.</p></div>}
      <ul className="portal-activity">{data.reviews.map(review => <li className="portal-activity-row" key={review.reviewId}>
        <div><strong>{review.rating} out of 5</strong>{review.comment && <p>{review.comment}</p>}</div>
        <time dateTime={review.createdAt}>{orderTime(review.createdAt)}</time>
      </li>)}</ul>
      {(cursors.length > 1 || data.nextCursor) && <div className="workspace-actions">
        <Button secondary disabled={cursors.length < 2} onClick={() => setCursors(list => list.slice(0, -1))}>Previous page</Button>
        <Button secondary disabled={!data.nextCursor} onClick={() => setCursors(list => [...list, data.nextCursor])}>Next page</Button>
      </div>}
    </>}</Resource>
  </Card>;
}
