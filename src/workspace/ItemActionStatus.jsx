import React from "react";
import { Button, ErrorBanner, Notice } from "../ui";

export default function ItemActionStatus({ action }) {
  return <>
    <ErrorBanner error={action.error}/>
    {action.error?.status === 409 && <Notice>Your changes are kept here. Reload the saved draft and access before saving again.</Notice>}
    {action.uncertain && <Notice>The save result is not confirmed. Retry the same request before editing further.
      <Button secondary loading={action.busy} onClick={action.retry}>Retry same request</Button></Notice>}
  </>;
}
