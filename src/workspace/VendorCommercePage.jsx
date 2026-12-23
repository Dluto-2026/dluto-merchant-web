import React from "react";
import { PortalTitle } from "./VendorNavigation";
import OrdersPage from "./VendorOrdersPage";
import VendorCapacity from "./VendorCapacity";
import VendorFeedback from "./VendorFeedback";
import VendorSettlements from "./VendorSettlements";
import VendorSupport from "./VendorSupport";

const sections = { orders: "Orders", capacity: "Pause & prep time", feedback: "Customer reviews", settlements: "Earnings & payouts", support: "Help" };
const supportKinds = { "support-pickup": "PICKUP", "support-order": "ORDER_REFUND", "support-payout": "PAYOUT" };
export const vendorPortalViews = [...Object.keys(sections), ...Object.keys(supportKinds)];

const descriptions = {
  orders: "Decide on new orders, track preparation, and hand them over for pickup.",
  capacity: "Set how long you usually take to prepare, and pause new orders when you are busy.",
  feedback: "See what customers say about your items.",
  settlements: "See what you earned order by order, your balance, payouts and downloadable statements.",
  support: "Tell us about a problem with an order or payout, and see our reply.",
};

export default function VendorCommercePage({ store, view, referenceId, navigate, onOrderDecision }) {
  const selected = supportKinds[view] ? "support" : view;
  const shopId = store.id;
  return <>
    <PortalTitle name={sections[selected]} description={descriptions[selected]} />
    {selected === "orders" && <OrdersPage storeId={shopId} onDecision={onOrderDecision} onReport={(kind, id) => navigate(kind, shopId, id)} />}
    {selected === "capacity" && <VendorCapacity storeId={shopId} />}
    {selected === "feedback" && <VendorFeedback storeId={shopId} />}
    {selected === "settlements" && <VendorSettlements store={store} onReport={id => navigate("support-payout", shopId, id)} />}
    {selected === "support" && <VendorSupport key={`${view}:${referenceId}`} store={store}
      initialKind={supportKinds[view]} initialReference={referenceId ?? ""} />}
  </>;
}
