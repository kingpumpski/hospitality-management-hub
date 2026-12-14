"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { getModule, type ModuleKey, type ModuleManifest } from "@/modules/registry";
import { DocumentPreview } from "@/components/document-preview";
import { ServiceReceiptPreview } from "@/components/service-receipt-preview";
import { calculateOrderTotals } from "@/modules/commerce/order-policy";
import { decimalToMinorUnits, money } from "@/modules/commerce/money";

export type WorkspaceRecord = {
  id: string;
  title: string;
  summary: string;
  owner: string;
  status: "OPEN" | "IN_PROGRESS" | "WAITING" | "COMPLETED";
  priority: "LOW" | "MEDIUM" | "HIGH";
  dueDate: string;
  updatedAt: string;
  details?: Record<string, string>;
  receipt?: {
    reference: string;
    customer: string;
    item: string;
    quantity: string;
    subtotalMinor: number;
    taxMinor: number;
    totalMinor: number;
    currency: string;
    paymentMethod: string;
    paidAt: string;
  };
};

const storagePrefix = "ghop.workspace.records.";

type ModuleField = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "date" | "time" | "number" | "select" | "textarea";
  placeholder?: string;
  required?: boolean;
  options?: string[];
  step?: string;
};

type ModuleFormProfile = { fields: ModuleField[]; serviceCheckout?: boolean };

const serviceFields: ModuleField[] = [
  { name: "customer", label: "Guest / customer", placeholder: "Customer name" },
  { name: "serviceItem", label: "Service / item", placeholder: "e.g. Dinner service, room service" , required: true },
  { name: "quantity", label: "Quantity", type: "number", step: "0.001", placeholder: "1", required: true },
  { name: "unitPrice", label: "Unit price", type: "number", step: "0.01", placeholder: "0.00", required: true },
  { name: "taxPercent", label: "Tax rate (%)", type: "number", step: "0.01", placeholder: "0" },
  { name: "currency", label: "Currency", type: "select", options: ["USD", "EUR", "GBP", "KES", "NGN", "GHS", "ZAR"] },
  { name: "paymentMethod", label: "Payment method", type: "select", options: ["Cash", "Card terminal", "Room folio", "Bank transfer", "Other"] },
];

const moduleFormProfiles: Record<ModuleKey, ModuleFormProfile> = {
  executive: { fields: [{ name: "metric", label: "KPI / exception", placeholder: "Occupancy variance" }, { name: "property", label: "Property", placeholder: "Property name" }, { name: "decision", label: "Decision required", type: "textarea" }] },
  "property-admin": { fields: [{ name: "propertyType", label: "Property type", type: "select", options: ["Hotel", "Resort", "Restaurant", "Mixed-use"] }, { name: "timezone", label: "Time zone", placeholder: "Africa/Nairobi" }, { name: "address", label: "Property address" }] },
  restaurant: { fields: [{ name: "table", label: "Table / area", placeholder: "Table 12" }, { name: "covers", label: "Party size", type: "number", step: "1" }, { name: "seatingTime", label: "Seating time", type: "time" }, ...serviceFields], serviceCheckout: true },
  pos: { fields: serviceFields, serviceCheckout: true },
  bar: { fields: [{ name: "tabName", label: "Tab name / table", placeholder: "Patio 4" }, { name: "server", label: "Server" }, ...serviceFields], serviceCheckout: true },
  pub: { fields: [{ name: "serviceArea", label: "Service area", placeholder: "Bar / dining room" }, { name: "orderType", label: "Order type", type: "select", options: ["Food", "Beverage", "Combined"] }, ...serviceFields], serviceCheckout: true },
  club: { fields: [{ name: "event", label: "Event / session", placeholder: "Event name" }, { name: "guestCount", label: "Guest count", type: "number", step: "1" }, { name: "membership", label: "Membership / VIP reference" }, ...serviceFields], serviceCheckout: true },
  cafeteria: { fields: [{ name: "mealPeriod", label: "Meal period", type: "select", options: ["Breakfast", "Lunch", "Dinner", "Snack"] }, { name: "pickupPoint", label: "Pickup point" }, ...serviceFields], serviceCheckout: true },
  "hotel-pms": { fields: [{ name: "guest", label: "Guest name", required: true }, { name: "roomType", label: "Room type", placeholder: "Deluxe king" }, { name: "checkIn", label: "Check-in", type: "date", required: true }, { name: "checkOut", label: "Check-out", type: "date", required: true }, { name: "adults", label: "Adults", type: "number", step: "1" }, { name: "bookingSource", label: "Booking source", type: "select", options: ["Direct", "Website", "Travel agent", "OTA", "Corporate"] }] },
  "front-desk": { fields: [{ name: "guest", label: "Guest name" }, { name: "room", label: "Room number" }, { name: "requestType", label: "Request type", type: "select", options: ["Arrival", "Check-in", "Check-out", "Guest request", "Complaint"] }, { name: "contact", label: "Contact details", type: "tel" }] },
  housekeeping: { fields: [{ name: "room", label: "Room number", required: true }, { name: "taskType", label: "Task", type: "select", options: ["Departure clean", "Stayover", "Deep clean", "Inspection", "Turndown"] }, { name: "assignedTo", label: "Assigned attendant" }, { name: "dueTime", label: "Due time", type: "time" }] },
  laundry: { fields: [{ name: "batchNumber", label: "Batch number" }, { name: "linenType", label: "Linen type", type: "select", options: ["Bed linen", "Towels", "Uniforms", "Guest laundry", "Other"] }, { name: "weightKg", label: "Weight (kg)", type: "number", step: "0.1" }, { name: "vendor", label: "Laundry provider" }] },
  "room-service": { fields: [{ name: "room", label: "Guest room", required: true }, { name: "deliveryTime", label: "Requested delivery", type: "time" }, ...serviceFields], serviceCheckout: true },
  kitchen: { fields: [{ name: "ticketNumber", label: "Ticket number" }, { name: "station", label: "Kitchen station", type: "select", options: ["Hot line", "Cold kitchen", "Pastry", "Grill", "Bar"] }, { name: "orderReference", label: "Order reference" }, { name: "allergens", label: "Allergen notes", type: "textarea" }] },
  inventory: { fields: [{ name: "sku", label: "SKU", required: true }, { name: "location", label: "Stock location" }, { name: "quantityOnHand", label: "Quantity on hand", type: "number", step: "0.001" }, { name: "unit", label: "Unit", placeholder: "Each / kg / L" }, { name: "reorderLevel", label: "Reorder level", type: "number", step: "0.001" }, { name: "expiryDate", label: "Expiry date", type: "date" }] },
  procurement: { fields: [{ name: "supplier", label: "Supplier", required: true }, { name: "requisition", label: "Requisition reference" }, { name: "amount", label: "Estimated amount", type: "number", step: "0.01" }, { name: "deliveryDate", label: "Required delivery", type: "date" }, { name: "approval", label: "Approval status", type: "select", options: ["Draft", "Pending approval", "Approved", "Rejected"] }] },
  finance: { fields: [{ name: "account", label: "Ledger account" }, { name: "transactionType", label: "Transaction type", type: "select", options: ["Revenue", "Expense", "Receivable", "Payable", "Adjustment"] }, { name: "amount", label: "Amount", type: "number", step: "0.01" }, { name: "currency", label: "Currency", type: "select", options: ["USD", "EUR", "GBP", "KES", "NGN", "GHS", "ZAR"] }, { name: "reference", label: "External reference" }] },
  workforce: { fields: [{ name: "department", label: "Department", type: "select", options: ["Front office", "Housekeeping", "Food & beverage", "Kitchen", "Facilities", "Administration"] }, { name: "shiftStart", label: "Shift start", type: "time" }, { name: "shiftEnd", label: "Shift end", type: "time" }, { name: "staffCount", label: "Staff required", type: "number", step: "1" }] },
  crm: { fields: [{ name: "guestName", label: "Guest name", required: true }, { name: "email", label: "Email", type: "email" }, { name: "phone", label: "Phone", type: "tel" }, { name: "loyaltyTier", label: "Loyalty tier", type: "select", options: ["Standard", "Silver", "Gold", "Platinum"] }, { name: "consent", label: "Contact consent", type: "select", options: ["Not recorded", "Email", "Phone", "All channels", "Opted out"] }] },
  events: { fields: [{ name: "eventType", label: "Event type", type: "select", options: ["Meeting", "Wedding", "Conference", "Banquet", "Private dining", "Other"] }, { name: "venue", label: "Venue / room" }, { name: "eventDate", label: "Event date", type: "date" }, { name: "attendees", label: "Expected attendees", type: "number", step: "1" }, { name: "budget", label: "Budget", type: "number", step: "0.01" }] },
  facilities: { fields: [{ name: "assetId", label: "Asset / equipment ID", required: true }, { name: "location", label: "Location" }, { name: "workType", label: "Work type", type: "select", options: ["Preventive maintenance", "Repair", "Inspection", "Safety check"] }, { name: "severity", label: "Severity", type: "select", options: ["Low", "Medium", "High", "Critical"] }] },
  "food-safety": { fields: [{ name: "controlPoint", label: "Control point", required: true }, { name: "location", label: "Kitchen / location" }, { name: "temperature", label: "Temperature", type: "number", step: "0.1" }, { name: "temperatureUnit", label: "Unit", type: "select", options: ["°C", "°F"] }, { name: "correctiveAction", label: "Corrective action", type: "textarea" }] },
  workflow: { fields: [{ name: "requester", label: "Requester" }, { name: "approver", label: "Approver" }, { name: "approvalType", label: "Approval type", type: "select", options: ["Purchase", "Refund", "Schedule", "Document", "Other"] }, { name: "decisionDue", label: "Decision due", type: "date" }] },
  communications: { fields: [{ name: "channel", label: "Channel", type: "select", options: ["In-app", "Email", "SMS", "Team message"] }, { name: "recipient", label: "Recipient" }, { name: "subject", label: "Subject", required: true }, { name: "message", label: "Message", type: "textarea" }] },
  documents: { fields: [{ name: "documentType", label: "Document type", type: "select", options: ["Contract", "Invoice", "Receipt", "Policy", "Checklist", "Other"] }, { name: "documentReference", label: "Document reference" }, { name: "documentUrl", label: "File URL / storage reference" }, { name: "retentionUntil", label: "Retention until", type: "date" }, { name: "reviewer", label: "Reviewer" }] },
  analytics: { fields: [{ name: "reportType", label: "Report type", type: "select", options: ["Revenue", "Occupancy", "Labour", "Inventory", "Guest experience"] }, { name: "periodStart", label: "Period start", type: "date" }, { name: "periodEnd", label: "Period end", type: "date" }, { name: "format", label: "Output format", type: "select", options: ["Table", "CSV", "Print-ready"] }] },
  "ai-assistant": { fields: [{ name: "question", label: "Business question", type: "textarea", required: true }, { name: "scope", label: "Property / module scope" }, { name: "evidence", label: "Evidence reference" }] },
  integrations: { fields: [{ name: "provider", label: "Provider", required: true }, { name: "integrationType", label: "Integration type", type: "select", options: ["PMS", "POS", "Payment", "Accounting", "Messaging", "Other"] }, { name: "environment", label: "Environment", type: "select", options: ["Sandbox", "Production"] }, { name: "lastSync", label: "Last sync", type: "date" }] },
  "saas-admin": { fields: [{ name: "tenant", label: "Tenant / group", required: true }, { name: "plan", label: "Plan", type: "select", options: ["Starter", "Growth", "Enterprise", "Franchise"] }, { name: "seatCount", label: "Licensed seats", type: "number", step: "1" }, { name: "renewalDate", label: "Renewal date", type: "date" }] },
  sustainability: { fields: [{ name: "resource", label: "Resource", type: "select", options: ["Food waste", "Energy", "Water", "Laundry", "Packaging"] }, { name: "quantity", label: "Quantity", type: "number", step: "0.001" }, { name: "unit", label: "Unit", placeholder: "kg / kWh / L" }, { name: "period", label: "Reporting period", type: "date" }] },
};

const profileDefaults: Record<ModuleKey, { entity: string; statuses: string[] }> = {
  executive: { entity: "Decision", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  "property-admin": { entity: "Configuration", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  restaurant: { entity: "Service session", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  pos: { entity: "Order", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  bar: { entity: "Bar tab", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  pub: { entity: "Pub service", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  club: { entity: "Guest entry", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  cafeteria: { entity: "Queue ticket", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  "hotel-pms": { entity: "Reservation", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  "front-desk": { entity: "Guest request", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  housekeeping: { entity: "Room task", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  laundry: { entity: "Laundry batch", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  "room-service": { entity: "Room request", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  kitchen: { entity: "Kitchen ticket", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  inventory: { entity: "Stock item", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  procurement: { entity: "Purchase request", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  finance: { entity: "Financial record", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  workforce: { entity: "Workforce action", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  crm: { entity: "Guest action", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  events: { entity: "Event", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  facilities: { entity: "Work order", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  "food-safety": { entity: "Compliance action", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  workflow: { entity: "Approval", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  communications: { entity: "Message", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  documents: { entity: "Document", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  analytics: { entity: "Report", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  "ai-assistant": { entity: "Insight", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  integrations: { entity: "Integration item", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  "saas-admin": { entity: "Tenant action", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
  sustainability: { entity: "Resource action", statuses: ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"] },
};

function seedRecords(manifest: ModuleManifest): WorkspaceRecord[] {
  const entity = profileDefaults[manifest.key].entity;
  return [
    { id: `${manifest.key}-001`, title:`${entity} — Morning review`, summary:`Review and coordinate the current ${manifest.name.toLowerCase()} workload.`, owner:"Operations team", status:"IN_PROGRESS", priority:"HIGH", dueDate:"2026-12-14", updatedAt:"2026-01-03T00:00:00.000Z", details:{} },
    { id: `${manifest.key}-002`, title:`${entity} — Exception follow-up`, summary:`Resolve an operational exception and notify the linked workspace.`, owner:"Duty manager", status:"WAITING", priority:"MEDIUM", dueDate:"2026-12-15", updatedAt:"2026-01-02T00:00:00.000Z", details:{} },
    { id: `${manifest.key}-003`, title:`${entity} — Daily completion`, summary:`Complete the daily controls and record evidence for audit.`, owner:"Property team", status:"OPEN", priority:"MEDIUM", dueDate:"2026-12-16", updatedAt:"2026-01-01T00:00:00.000Z", details:{} },
  ];
}

function storageKey(key: ModuleKey) {
  return `${storagePrefix}${key}`;
}

function isWorkspaceRecord(value: unknown): value is WorkspaceRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const details = record.details;
  const receipt = record.receipt;
  const receiptRecord = receipt && typeof receipt === "object" && !Array.isArray(receipt)
    ? receipt as Record<string, unknown>
    : null;
  return typeof record.id === "string" &&
    typeof record.title === "string" &&
    typeof record.summary === "string" &&
    typeof record.owner === "string" &&
    ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"].includes(String(record.status)) &&
    ["LOW", "MEDIUM", "HIGH"].includes(String(record.priority)) &&
    typeof record.dueDate === "string" &&
    typeof record.updatedAt === "string" &&
    (details === undefined || (!!details && typeof details === "object" && !Array.isArray(details) && Object.values(details).every((item) => typeof item === "string"))) &&
    (receipt === undefined || (!!receiptRecord &&
      typeof receiptRecord.reference === "string" &&
      typeof receiptRecord.customer === "string" &&
      typeof receiptRecord.item === "string" &&
      typeof receiptRecord.quantity === "string" &&
      typeof receiptRecord.subtotalMinor === "number" && Number.isFinite(receiptRecord.subtotalMinor) &&
      typeof receiptRecord.taxMinor === "number" && Number.isFinite(receiptRecord.taxMinor) &&
      typeof receiptRecord.totalMinor === "number" && Number.isFinite(receiptRecord.totalMinor) &&
      typeof receiptRecord.currency === "string" &&
      typeof receiptRecord.paymentMethod === "string" &&
      typeof receiptRecord.paidAt === "string"));
}

function reportStorageError(message: string) {
  window.dispatchEvent(new CustomEvent("ghop:storage-error", { detail: message }));
}

function createIdentifier(prefix: string) {
  const entropy = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${entropy}`;
}

function createReceiptReference() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return createIdentifier(`GHOP-${date}`).toUpperCase();
}

export function ModuleWorkspace({ manifest }: { manifest: ModuleManifest }) {
  const [records, setRecords] = useState<WorkspaceRecord[]>(() => seedRecords(manifest));
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [priority, setPriority] = useState("ALL");
  const [sort, setSort] = useState<"updated" | "due" | "title">("updated");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<WorkspaceRecord | null>(null);
  const [editing, setEditing] = useState<WorkspaceRecord | null>(null);
  const [toast, setToast] = useState("");
  const [ready, setReady] = useState(false);
  const entity = profileDefaults[manifest.key].entity;
  const formProfile = moduleFormProfiles[manifest.key];
  const [checkout, setCheckout] = useState({ item: "", quantity: "1", unitPrice: "", taxPercent: "0", currency: "USD" });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      let canPersist = true;
      try {
        const saved = window.localStorage.getItem(storageKey(manifest.key));
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.every(isWorkspaceRecord)) {
            setRecords(parsed);
          } else {
            canPersist = false;
            setToast("Saved drafts are invalid; showing sample records instead.");
          }
        }
      } catch (cause) {
        canPersist = false;
        setToast(cause instanceof Error
          ? `Saved drafts could not be loaded: ${cause.message}`
          : "Saved drafts could not be loaded; showing sample records instead.");
      }
      setReady(canPersist);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [manifest.key]);

  useEffect(() => {
    if (!ready) return;
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(storageKey(manifest.key), JSON.stringify(records));
    } catch (cause) {
      reportStorageError(cause instanceof Error
        ? `Draft changes could not be saved: ${cause.message}`
        : "Draft changes could not be saved in this browser.");
    }
  }, [manifest.key, ready, records]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    function handleStorageError(event: Event) {
      const message = (event as CustomEvent<string>).detail;
      if (message) setToast(message);
    }
    window.addEventListener("ghop:storage-error", handleStorageError);
    return () => window.removeEventListener("ghop:storage-error", handleStorageError);
  }, []);

  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = records.filter((record) =>
      (status === "ALL" || record.status === status) &&
      (priority === "ALL" || record.priority === priority) &&
      (!normalized || [record.title, record.summary, record.owner, record.status, record.priority]
        .some((value) => value.toLowerCase().includes(normalized))),
    );
    return [...filtered].sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "due") return a.dueDate.localeCompare(b.dueDate);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [priority, query, records, sort, status]);

  const counts = useMemo(() => ({
    total: records.length,
    open: records.filter((record) => record.status === "OPEN").length,
    progress: records.filter((record) => record.status === "IN_PROGRESS").length,
    waiting: records.filter((record) => record.status === "WAITING").length,
    completed: records.filter((record) => record.status === "COMPLETED").length,
  }), [records]);

  function broadcast(message: string) {
    const activity = {
      id: createIdentifier(manifest.key),
      module: manifest.key,
      moduleName: manifest.name,
      route: manifest.route,
      message,
      occurredAt: new Date().toISOString(),
    };
    let saved = false;
    try {
      const current: unknown = JSON.parse(window.localStorage.getItem("ghop.workspace.activity") ?? "[]");
      if (!Array.isArray(current)) throw new Error("Saved activity is not a list.");
      window.localStorage.setItem("ghop.workspace.activity", JSON.stringify([activity, ...current].slice(0, 30)));
      saved = true;
    } catch (cause) {
      setToast(cause instanceof Error
        ? `Activity could not be saved: ${cause.message}`
        : "Activity could not be saved in this browser.");
    }
    if (saved) {
      window.dispatchEvent(new CustomEvent("ghop:workspace-change", { detail: activity }));
      setToast(message);
    }
  }

  function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const summary = String(form.get("summary") ?? "").trim();
    if (!title) {
      setToast("Enter a title before saving.");
      return;
    }
    const details = Object.fromEntries(formProfile.fields.map((field) => [
      field.name,
      String(form.get(field.name) ?? "").trim(),
    ]));
    let receipt: WorkspaceRecord["receipt"] | undefined = editing?.receipt;
    if (formProfile.serviceCheckout && !editing?.receipt) {
      try {
        const currency = details.currency || "USD";
        const quantityMilli = Math.round(Number(details.quantity || "1") * 1000);
        const unitAmount = decimalToMinorUnits(details.unitPrice || "0");
        const taxBasisPoints = Math.round(Number(details.taxPercent || "0") * 100);
        const order = calculateOrderTotals([{
          itemId: `${manifest.key}-service`,
          description: details.serviceItem || title,
          quantityMilli,
          unitPrice: money(unitAmount, currency),
        }], taxBasisPoints);
        if (order.total.amountMinor <= 0) throw new Error("Enter a service price greater than zero to issue a receipt.");
        const receiptReference = createReceiptReference();
        receipt = {
          reference: receiptReference,
          customer: details.customer || details.guest || details.guestName || "Walk-in customer",
          item: details.serviceItem || title,
          quantity: details.quantity || "1",
          subtotalMinor: order.subtotal.amountMinor,
          taxMinor: order.tax.amountMinor,
          totalMinor: order.total.amountMinor,
          currency,
          paymentMethod: details.paymentMethod || "Cash",
          paidAt: new Date().toISOString(),
        };
      } catch (cause) {
        setToast(cause instanceof Error ? cause.message : "Check the service amount and tax rate.");
        return;
      }
    }
    const next: WorkspaceRecord = {
      id: editing?.id ?? createIdentifier(manifest.key),
      title,
      summary,
      owner: String(form.get("owner") ?? "").trim() || "Unassigned",
      status: String(form.get("status") ?? "OPEN") as WorkspaceRecord["status"],
      priority: String(form.get("priority") ?? "MEDIUM") as WorkspaceRecord["priority"],
      dueDate: String(form.get("dueDate") ?? ""),
      updatedAt: new Date().toISOString(),
      details,
      receipt,
    };
    setReady(true);
    setRecords((current) => editing
      ? current.map((record) => record.id === editing.id ? next : record)
      : [next, ...current]);
    setDialogOpen(false);
    setEditing(null);
    broadcast(receipt ? `Payment recorded locally for ${receipt.customer}; receipt ${receipt.reference} is ready.` : editing ? `${entity} updated` : `${entity} created`);
  }

  function advanceRecord(record: WorkspaceRecord) {
    const order: WorkspaceRecord["status"][] = ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"];
    const nextStatus = order[Math.min(order.indexOf(record.status) + 1, order.length - 1)];
    const next = { ...record, status: nextStatus, updatedAt: new Date().toISOString() };
    setReady(true);
    setRecords((current) => current.map((item) => item.id === record.id ? next : item));
    if (selected?.id === record.id) setSelected(next);
    broadcast(`${record.title} moved to ${nextStatus.toLowerCase().replace("_", " ")}`);
  }

  function deleteRecord(record: WorkspaceRecord) {
    setReady(true);
    setRecords((current) => current.filter((item) => item.id !== record.id));
    setSelected(null);
    broadcast(`${entity} deleted`);
  }

  return (
    <>
      <section className="ghop-module-kpis" aria-label={`${manifest.name} summary`}>
        <div><span>Total records</span><strong>{counts.total}</strong></div>
        <div><span>Open</span><strong>{counts.open}</strong></div>
        <div><span>In progress</span><strong>{counts.progress}</strong></div>
        <div><span>Waiting</span><strong>{counts.waiting}</strong></div>
        <div><span>Completed</span><strong>{counts.completed}</strong></div>
      </section>

      <section className="ghop-module-controls" aria-label="Workspace filters">
        <label><span>Search</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${entity.toLowerCase()} records`} /></label>
        <label><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="ALL">All statuses</option><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="WAITING">Waiting</option><option value="COMPLETED">Completed</option></select></label>
        <label><span>Priority</span><select value={priority} onChange={(event) => setPriority(event.target.value)}><option value="ALL">All priorities</option><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>
        <label><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="updated">Recently updated</option><option value="due">Due date</option><option value="title">Title</option></select></label>
        <DocumentPreview title={`${manifest.name} report`} moduleName={manifest.name} records={visible} />
        <button type="button" className="ghop-primary-action" onClick={() => {
          setEditing(null);
          setCheckout({ item: "", quantity: "1", unitPrice: "", taxPercent: "0", currency: "USD" });
          setDialogOpen(true);
        }}>+ Add {entity}</button>
      </section>

      <section className="ghop-module-table" aria-label={`${manifest.name} records`}>
        <div className="ghop-module-table-heading"><span>{entity}</span><span>Owner</span><span>Priority</span><span>Due</span><span>Status</span><span /></div>
        {visible.length === 0 ? (
          <div className="ghop-module-empty"><strong>No records match the current view</strong><p>Clear filters or create a new {entity.toLowerCase()}.</p></div>
        ) : visible.map((record) => (
          <article className="ghop-module-row" key={record.id}>
            <button type="button" className="ghop-module-record" onClick={() => setSelected(record)}>
              <strong>{record.title}</strong><small>{record.summary}</small>
            </button>
            <span>{record.owner}</span>
            <span><b className={`ghop-priority ${record.priority.toLowerCase()}`}>{record.priority}</b></span>
            <time dateTime={record.dueDate}>{record.dueDate || "No date"}</time>
            <span><b className={`ghop-status ${record.status.toLowerCase()}`}>{record.status.replace("_", " ")}</b></span>
            {record.receipt
              ? <button type="button" className="ghop-row-action" onClick={() => setSelected(record)}>Receipt</button>
              : <button type="button" className="ghop-row-action" onClick={() => advanceRecord(record)} disabled={record.status === "COMPLETED"}>{record.status === "COMPLETED" ? "Done" : "Advance"}</button>}
          </article>
        ))}
      </section>

      <section className="ghop-linked-workspaces">
        <div><span className="ghop-panel-label">CONNECTED WORKSPACES</span><h2>Coordinate the next action</h2></div>
        {manifest.dependencies.length ? manifest.dependencies.map((key) => {
          const dependency = getModule(key);
          return dependency ? <Link href={dependency.route} key={key}><strong>{dependency.name}</strong><span>Open dependency →</span></Link> : null;
        }) : <p>No dependencies are declared for this module.</p>}
      </section>

      {dialogOpen ? (
        <div className="ghop-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <section className="ghop-dialog" role="dialog" aria-modal="true" aria-labelledby="ghop-dialog-title">
            <header><div><span className="ghop-panel-label">{editing ? "EDIT RECORD" : "NEW RECORD"}</span><h2 id="ghop-dialog-title">{editing ? `Edit ${entity}` : `Add ${entity}`}</h2></div><button type="button" aria-label="Close dialog" onClick={() => setDialogOpen(false)}>×</button></header>
            <form onSubmit={saveRecord} key={`${manifest.key}-${editing?.id ?? "new"}`}>
              <label className="ghop-dialog-field"><span>{entity} name / reference</span><input name="title" placeholder={`${entity} name or reference`} defaultValue={editing?.title ?? ""} required /></label>
              <label className="ghop-dialog-field"><span>Notes</span><textarea name="summary" defaultValue={editing?.summary ?? ""} rows={3} placeholder={`Notes about this ${entity.toLowerCase()}`} /></label>
              {formProfile.fields.length ? (
                <div className="ghop-module-form-grid">
                  {formProfile.fields.map((field) => (
                    <label className={`ghop-dialog-field ${field.type === "textarea" ? "wide" : ""}`} key={field.name}>
                      <span>{field.label}</span>
                      {field.type === "select" ? (
                        <select
                          name={field.name}
                          defaultValue={editing?.details?.[field.name] ?? field.options?.[0] ?? ""}
                          required={field.required}
                          onChange={formProfile.serviceCheckout ? (event) => {
                            const target = event.currentTarget.form;
                            if (!target) return;
                            const values = new FormData(target);
                            setCheckout({
                              item: String(values.get("serviceItem") ?? ""),
                              quantity: String(values.get("quantity") ?? "1"),
                              unitPrice: String(values.get("unitPrice") ?? ""),
                              taxPercent: String(values.get("taxPercent") ?? "0"),
                              currency: String(values.get("currency") ?? "USD"),
                            });
                          } : undefined}
                        >
                          {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      ) : field.type === "textarea" ? (
                        <textarea name={field.name} rows={3} defaultValue={editing?.details?.[field.name] ?? ""} placeholder={field.placeholder} required={field.required} />
                      ) : (
                        <input
                          name={field.name}
                          type={field.type ?? "text"}
                          step={field.step}
                          min={field.type === "number" ? "0" : undefined}
                          placeholder={field.placeholder}
                          defaultValue={editing?.details?.[field.name] ?? (field.name === "quantity" ? "1" : field.name === "currency" ? "USD" : field.name === "taxPercent" ? "0" : "")}
                          required={field.required}
                          onChange={formProfile.serviceCheckout ? (event) => {
                            const target = event.currentTarget.form;
                            if (!target) return;
                            const values = new FormData(target);
                            setCheckout({
                              item: String(values.get("serviceItem") ?? ""),
                              quantity: String(values.get("quantity") ?? "1"),
                              unitPrice: String(values.get("unitPrice") ?? ""),
                              taxPercent: String(values.get("taxPercent") ?? "0"),
                              currency: String(values.get("currency") ?? "USD"),
                            });
                          } : undefined}
                        />
                      )}
                    </label>
                  ))}
                </div>
              ) : null}
              {formProfile.serviceCheckout ? (
                <div className="ghop-checkout-summary" aria-live="polite">
                  <span>{checkout.item || "Service total preview"}</span>
                  <strong>{(() => {
                    try {
                      const unitPriceMinor = decimalToMinorUnits(checkout.unitPrice || "0");
                      const quantityMilli = Math.round(Number(checkout.quantity || "1") * 1000);
                      const totals = calculateOrderTotals([{ itemId: "preview", description: checkout.item || "Service", quantityMilli, unitPrice: money(unitPriceMinor, checkout.currency) }], Math.round(Number(checkout.taxPercent || "0") * 100));
                      return new Intl.NumberFormat(undefined, { style: "currency", currency: checkout.currency }).format(totals.total.amountMinor / 100);
                    } catch {
                      return "Enter valid quantity, amount and tax";
                    }
                  })()}</strong>
                  <small>Development payment record only. No card or payment gateway is connected.</small>
                </div>
              ) : null}
              <div className="ghop-dialog-grid">
                <label className="ghop-dialog-field"><span>Owner</span><input name="owner" defaultValue={editing?.owner ?? ""} /></label>
                <label className="ghop-dialog-field"><span>Due date</span><input name="dueDate" type="date" defaultValue={editing?.dueDate ?? ""} /></label>
                <label className="ghop-dialog-field"><span>Status</span><select name="status" defaultValue={editing?.status ?? "OPEN"}><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="WAITING">Waiting</option><option value="COMPLETED">Completed</option></select></label>
                <label className="ghop-dialog-field"><span>Priority</span><select name="priority" defaultValue={editing?.priority ?? "MEDIUM"}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>
              </div>
              <footer><button type="button" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="ghop-primary-action">{editing ? "Save changes" : `Create ${entity}`}</button></footer>
            </form>
          </section>
        </div>
      ) : null}

      {selected ? (
        <aside className="ghop-detail-drawer" aria-label={`${entity} details`}>
          <header><div><span className="ghop-panel-label">RECORD DETAILS</span><h2>{selected.title}</h2></div><button type="button" aria-label="Close details" onClick={() => setSelected(null)}>×</button></header>
          <p>{selected.summary || "No summary has been recorded."}</p>
          <dl><div><dt>Owner</dt><dd>{selected.owner}</dd></div><div><dt>Status</dt><dd>{selected.status.replace("_", " ")}</dd></div><div><dt>Priority</dt><dd>{selected.priority}</dd></div><div><dt>Due date</dt><dd>{selected.dueDate || "No date"}</dd></div>
            {Object.entries(selected.details ?? {}).filter(([, value]) => value).map(([key, value]) => <div key={key}><dt>{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`).replace(/^./, (letter) => letter.toUpperCase())}</dt><dd>{value}</dd></div>)}
          </dl>
          {selected.receipt ? <ServiceReceiptPreview record={selected} moduleName={manifest.name} /> : null}
          <div className="ghop-detail-actions">
            {!selected.receipt ? <button type="button" onClick={() => {
              setEditing(selected);
              setCheckout({
                item: selected.details?.serviceItem ?? "",
                quantity: selected.details?.quantity ?? "1",
                unitPrice: selected.details?.unitPrice ?? "",
                taxPercent: selected.details?.taxPercent ?? "0",
                currency: selected.details?.currency ?? "USD",
              });
              setDialogOpen(true);
            }}>Edit</button> : null}
            {!selected.receipt ? <button type="button" onClick={() => advanceRecord(selected)} disabled={selected.status === "COMPLETED"}>Advance status</button> : null}
            {!selected.receipt ? <button type="button" className="danger" onClick={() => deleteRecord(selected)}>Delete</button> : <small>Receipt-backed payments are locked; use an authorized finance adjustment workflow.</small>}
          </div>
        </aside>
      ) : null}

      {toast ? <div className="ghop-toast" role="status">{toast}</div> : null}
    </>
  );
}
