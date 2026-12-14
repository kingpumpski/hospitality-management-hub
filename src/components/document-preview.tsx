"use client";

import { useEffect, useRef, useState } from "react";
import type { WorkspaceRecord } from "@/components/module-workspace";

export function DocumentPreview({
  title,
  moduleName,
  records,
}: {
  title: string;
  moduleName: string;
  records: readonly WorkspaceRecord[];
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function printPreview() {
    window.print();
  }

  function downloadCsv() {
    const escape = (value: string) => {
      const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Title", "Summary", "Owner", "Priority", "Due date", "Status", "Module details", "Receipt reference", "Receipt total"];
    const rows = records.map((record) => [
      record.title,
      record.summary,
      record.owner,
      record.priority,
      record.dueDate,
      record.status.replaceAll("_", " "),
      Object.entries(record.details ?? {}).map(([key, value]) => `${key}: ${value}`).join("; "),
      record.receipt?.reference ?? "",
      record.receipt ? `${record.receipt.currency} ${(record.receipt.totalMinor / 100).toFixed(2)}` : "",
    ]);
    const csv = [header, ...rows].map((row) => row.map(escape).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    if (!url) return;
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <button type="button" className="ghop-secondary-action" onClick={() => setOpen(true)}>Preview report</button>
      {open ? (
        <dialog
          ref={dialogRef}
          className="ghop-document-dialog"
          onClose={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        >
          <section className="ghop-document-page" aria-label={`${title} preview`}>
            <header className="ghop-document-toolbar">
              <div><span>DOCUMENT PREVIEW</span><strong>{title}</strong></div>
              <div>
                <button type="button" onClick={downloadCsv}>Download CSV</button>
                <button type="button" className="ghop-primary-action" onClick={printPreview}>Print</button>
                <button type="button" aria-label="Close preview" onClick={() => setOpen(false)}>×</button>
              </div>
            </header>
            <article className="ghop-document-content">
              <div className="ghop-document-heading">
                <span className="ghop-document-mark">G</span>
                <div><strong>Global Hospitality Operations</strong><small>{moduleName}</small></div>
              </div>
              <h1>{title}</h1>
              <p className="ghop-document-meta">Generated {new Date().toLocaleString()} · {records.length} records</p>
              <table>
                <thead><tr><th>Record</th><th>Owner</th><th>Priority</th><th>Due date</th><th>Status</th><th>Module details</th><th>Receipt</th></tr></thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record.id}>
                      <td><strong>{record.title}</strong><small>{record.summary}</small></td>
                      <td>{record.owner}</td>
                      <td>{record.priority}</td>
                      <td>{record.dueDate || "No date"}</td>
                      <td>{record.status.replaceAll("_", " ")}</td>
                      <td>{Object.entries(record.details ?? {}).filter(([, value]) => value).map(([key, value]) => <small key={key}>{key}: {value}<br /></small>)}</td>
                      <td>{record.receipt ? `${record.receipt.reference} · ${new Intl.NumberFormat(undefined, { style: "currency", currency: record.receipt.currency }).format(record.receipt.totalMinor / 100)}` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {records.length === 0 ? <p className="ghop-document-empty">No records are included in this report.</p> : null}
              <footer><span>GHOP operational document</span><span>Page 1 of 1</span></footer>
            </article>
          </section>
        </dialog>
      ) : null}
    </>
  );
}
