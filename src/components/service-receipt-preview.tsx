"use client";

import { useEffect, useRef, useState } from "react";
import type { WorkspaceRecord } from "@/components/module-workspace";

function amount(value: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value / 100);
}

export function ServiceReceiptPreview({
  record,
  moduleName,
}: {
  record: WorkspaceRecord;
  moduleName: string;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const receipt = record.receipt;

  useEffect(() => {
    if (!dialog.current) return;
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);

  if (!receipt) return null;

  return (
    <>
      <button type="button" className="ghop-receipt-open" onClick={() => setOpen(true)}>Preview service receipt</button>
      {open ? (
        <dialog
          ref={dialog}
          className="ghop-receipt-dialog"
          onClose={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        >
          <div className="ghop-receipt-toolbar">
            <strong>Receipt preview</strong>
            <div>
              <button type="button" onClick={() => window.print()}>Print / Save PDF</button>
              <button type="button" aria-label="Close receipt" onClick={() => setOpen(false)}>×</button>
            </div>
          </div>
          <article className="ghop-receipt-paper">
            <div className="ghop-receipt-brand"><span>G</span><div><strong>GHOP Hospitality</strong><small>{moduleName}</small></div></div>
            <p className="ghop-receipt-label">SERVICE PAYMENT RECEIPT</p>
            <h1>{receipt.reference}</h1>
            <div className="ghop-receipt-meta">
              <div><small>Customer</small><strong>{receipt.customer}</strong></div>
              <div><small>Issued</small><strong>{new Date(receipt.paidAt).toLocaleString()}</strong></div>
              <div><small>Payment method</small><strong>{receipt.paymentMethod}</strong></div>
            </div>
            <table>
              <thead><tr><th>Service</th><th>Qty</th><th>Amount</th></tr></thead>
              <tbody><tr><td>{receipt.item}</td><td>{receipt.quantity}</td><td>{amount(receipt.subtotalMinor, receipt.currency)}</td></tr></tbody>
            </table>
            <dl className="ghop-receipt-totals">
              <div><dt>Subtotal</dt><dd>{amount(receipt.subtotalMinor, receipt.currency)}</dd></div>
              <div><dt>Tax</dt><dd>{amount(receipt.taxMinor, receipt.currency)}</dd></div>
              <div className="total"><dt>Amount recorded</dt><dd>{amount(receipt.totalMinor, receipt.currency)}</dd></div>
            </dl>
            <p className="ghop-receipt-disclaimer">Development receipt for local testing. Payment was recorded in this browser only; this is not confirmation from a payment processor or a tax invoice.</p>
            <footer>Thank you · Keep this receipt for your records</footer>
          </article>
        </dialog>
      ) : null}
    </>
  );
}
