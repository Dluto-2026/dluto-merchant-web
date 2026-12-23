import React, { useState } from "react";
import { Button } from "../ui";
import ReviewPage from "./ReviewPage";
import AdminShopsPage from "./AdminShopsPage";
import { AdminVendorSupport } from "./VendorSupport";
export default function AdminPage() {
  const [tab, setTab] = useState("reviews");
  return (
    <>
      <h1>Administration</h1>
      <div className="workspace-actions">
        <Button secondary onClick={() => setTab("reviews")}>
          Registration review
        </Button>
        <Button secondary onClick={() => setTab("shops")}>
          Shops and zones
        </Button>
        <Button secondary onClick={() => setTab("vendor-support")}>Vendor support</Button>
      </div>
      {tab === "reviews" && <ReviewPage />}
      {tab === "shops" && <AdminShopsPage />}
      {tab === "vendor-support" && <AdminVendorSupport />}
    </>
  );
}
