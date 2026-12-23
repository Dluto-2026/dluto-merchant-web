import React from 'react';
import { Button, ErrorBanner, Notice } from '../ui';
export default function CatalogCommandStatus({ command }) {
  return <><ErrorBanner error={command.error}/>
    {command.marker && <Notice>Command outcome is unresolved. New commands are blocked until this is reconciled.
      {command.retry && <Button secondary loading={command.busy} onClick={command.retry}>Retry exact request</Button>}
      <Button secondary loading={command.busy} onClick={command.recover}>Check recorded receipt</Button>
    </Notice>}
    {command.receipt && <details><summary>Recorded command receipt</summary><pre>{JSON.stringify(command.receipt, null, 2)}</pre></details>}
  </>;
}
