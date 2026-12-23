import React, { useEffect, useRef, useState } from "react";
import { Button, Card, ErrorBanner, Field } from "../ui";
import { requestKey } from "../api";
import { adminApi } from "./api";
import {
  DataFields,
  Facts,
  Pager,
  Resource,
  Select,
  useResource,
  useAction,
} from "./shared";
export default function ReviewPage() {
  const [status, setStatus] = useState("SUBMITTED_PENDING_REVIEW"),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState(null);
  const queue = useResource(
    () => adminApi.queue(status, page),
    `reviews:${status}:${page}`,
  );
  return (
    <>
      <Select
        label="Review status"
        value={status}
        onChange={(value) => {
          setStatus(value);
          setPage(0);
          setSelected(null);
        }}
      >
        {["SUBMITTED_PENDING_REVIEW", "APPROVED", "CHANGES_REQUESTED"].map(
          (item) => (
            <option key={item}>{item}</option>
          ),
        )}
      </Select>
      <Resource resource={queue}>
        {(data) => (
          <>
            {data.applications.length === 0 && (
              <p>No registrations in this queue.</p>
            )}
            {data.applications.map((item) => (
              <div className="workspace-row" key={item.resId}>
                <span>
                  #{item.resId} · {item.name} · {item.status}
                </span>
                <Button secondary onClick={() => setSelected(item.resId)}>
                  Inspect
                </Button>
              </div>
            ))}
            <Pager page={page} setPage={setPage} data={data} />
          </>
        )}
      </Resource>
      {selected && (
        <Review
          key={selected}
          id={selected}
          onDecision={() => {
            queue.reload();
          }}
        />
      )}
    </>
  );
}
function Review({ id, onDecision }) {
  const [revision, setRevision] = useState(0),
    [reason, setReason] = useState(""),
    [decision, setDecision] = useState("APPROVED"),
    [message, setMessage] = useState("");
  const result = useResource(
      () => Promise.all([1, 2, 3].map((step) => adminApi.step(id, step))),
      `review:${id}:${revision}`,
    ),
    action = useAction(),
    pending = useRef(null);
  async function decide(snapshot) {
    const body = { expectedVersion: snapshot.version, decision, reason },
      fingerprint = JSON.stringify(body);
    if (pending.current?.fingerprint !== fingerprint)
      pending.current = { fingerprint, key: requestKey() };
    const response = await adminApi.decide(id, body, pending.current.key);
    pending.current = null;
    setMessage(
      response.shopId
        ? `Decision saved. Shop ${response.shopId} awaits activation.`
        : "Decision saved.",
    );
    setRevision((value) => value + 1);
    onDecision();
  }
  return (
    <Card title={`Application #${id}`}>
      <ErrorBanner error={action.error} />
      {message && <p role="status">{message}</p>}
      <Resource resource={result}>
        {(steps) => {
          const snapshot = steps[2];
          return (
            <>
              <Facts
                values={{
                  Status: snapshot.status,
                  Version: snapshot.version,
                  "Shop ID": snapshot.shopId,
                }}
              />
              {steps.map((step, index) => (
                <details key={index} open>
                  <summary>Step {index + 1}</summary>
                  <DataFields value={step.data} />
                </details>
              ))}
              <h3>Submitted evidence</h3>
              {snapshot.files?.map((file) => (
                <Evidence key={file.fileId} id={id} file={file} />
              ))}
              {snapshot.status === "SUBMITTED_PENDING_REVIEW" && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    action.run(() => decide(snapshot));
                  }}
                >
                  <Select
                    label="Decision"
                    value={decision}
                    onChange={setDecision}
                  >
                    <option value="APPROVED">Approve</option>
                    <option value="CHANGES_REQUESTED">Request changes</option>
                  </Select>
                  <Field
                    label="Review reason"
                    value={reason}
                    onChange={setReason}
                    required
                    maxLength={2000}
                  />
                  <Button type="submit" loading={action.busy}>
                    Save decision
                  </Button>
                </form>
              )}
              {snapshot.status === "APPROVED" && !snapshot.shopId && (
                <Button
                  loading={action.busy}
                  onClick={() =>
                    action.run(async () => {
                      const value = await adminApi.provision(id);
                      setMessage(`Shop ${value.shopId} provisioned.`);
                      setRevision((value) => value + 1);
                      onDecision();
                    })
                  }
                >
                  Provision approved shop
                </Button>
              )}
              <Button
                secondary
                onClick={() => setRevision((value) => value + 1)}
              >
                Reload registration
              </Button>
            </>
          );
        }}
      </Resource>
    </Card>
  );
}
export function Evidence({ id, file, loadFile }) {
  const [url, setUrl] = useState(null),
    action = useAction(),
    generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function preview() {
    const current = ++generation.current,
      blob = await (loadFile ? loadFile() : adminApi.file(id, file.fileId));
    if (current === generation.current) setUrl(URL.createObjectURL(blob));
  }
  return (
    <section className="workspace-evidence">
      <strong>
        {file.purpose} · {file.name || file.fileName || file.fileId} ·{" "}
        {file.status}
      </strong>
      <ErrorBanner error={action.error} />
      <div className="workspace-actions">
        <Button
          secondary
          loading={action.busy}
          onClick={() => action.run(preview)}
        >
          Load private document
        </Button>
        {url && (
          <>
            <a href={url} download={file.name || file.fileName || "document"}>
              Download
            </a>
            <Button
              secondary
              onClick={() => {
                generation.current++;
                setUrl(null);
              }}
            >
              Close preview
            </Button>
          </>
        )}
      </div>
      {url &&
        (file.contentType?.startsWith("image/") ? (
          <img
            className="workspace-preview"
            src={url}
            alt={`${file.purpose} evidence`}
          />
        ) : (
          <iframe
            className="workspace-preview"
            src={url}
            title={`${file.purpose} document`}
          />
        ))}
    </section>
  );
}
