"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { getModule, type ModuleKey, type ModuleManifest } from "@/modules/registry";
import { DocumentPreview } from "@/components/document-preview";

export type WorkspaceRecord = {
  id: string;
  title: string;
  summary: string;
  owner: string;
  status: "OPEN" | "IN_PROGRESS" | "WAITING" | "COMPLETED";
  priority: "LOW" | "MEDIUM" | "HIGH";
  dueDate: string;
  updatedAt: string;
};

const storagePrefix = "ghop.workspace.records.";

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
  const now = new Date();
  const iso = (offset: number) => {
    const date = new Date(now);
    date.setDate(date.getDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  return [
    { id: `${manifest.key}-001`, title:`${entity} — Morning review`, summary:`Review and coordinate the current ${manifest.name.toLowerCase()} workload.`, owner:"Operations team", status:"IN_PROGRESS", priority:"HIGH", dueDate:iso(0), updatedAt:new Date().toISOString() },
    { id: `${manifest.key}-002`, title:`${entity} — Exception follow-up`, summary:`Resolve an operational exception and notify the linked workspace.`, owner:"Duty manager", status:"WAITING", priority:"MEDIUM", dueDate:iso(1), updatedAt:new Date().toISOString() },
    { id: `${manifest.key}-003`, title:`${entity} — Daily completion`, summary:`Complete the daily controls and record evidence for audit.`, owner:"Property team", status:"OPEN", priority:"MEDIUM", dueDate:iso(2), updatedAt:new Date().toISOString() },
  ];
}

function storageKey(key: ModuleKey) {
  return `${storagePrefix}${key}`;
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

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(storageKey(manifest.key));
        if (saved) setRecords(JSON.parse(saved) as WorkspaceRecord[]);
      } catch {
        // Seed records remain available when browser storage is unavailable.
      }
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [manifest.key]);

  useEffect(() => {
    if (!ready) return;
    if (typeof window === "undefined") return;
    window.localStorage.setItem(storageKey(manifest.key), JSON.stringify(records));
  }, [manifest.key, ready, records]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
    window.dispatchEvent(new CustomEvent("ghop:workspace-change", { detail: { module: manifest.key, message } }));
    setToast(message);
  }

  function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const summary = String(form.get("summary") ?? "").trim();
    if (!title) return;
    const next: WorkspaceRecord = {
      id: editing?.id ?? `${manifest.key}-${typeof crypto.randomUUID === "function" ? crypto.randomUUID().slice(0, 8) : `${Date.now()}`}`,
      title,
      summary,
      owner: String(form.get("owner") ?? "").trim() || "Unassigned",
      status: String(form.get("status") ?? "OPEN") as WorkspaceRecord["status"],
      priority: String(form.get("priority") ?? "MEDIUM") as WorkspaceRecord["priority"],
      dueDate: String(form.get("dueDate") ?? ""),
      updatedAt: new Date().toISOString(),
    };
    setRecords((current) => editing
      ? current.map((record) => record.id === editing.id ? next : record)
      : [next, ...current]);
    setDialogOpen(false);
    setEditing(null);
    broadcast(editing ? `${entity} updated` : `${entity} created`);
  }

  function advanceRecord(record: WorkspaceRecord) {
    const order: WorkspaceRecord["status"][] = ["OPEN", "IN_PROGRESS", "WAITING", "COMPLETED"];
    const nextStatus = order[Math.min(order.indexOf(record.status) + 1, order.length - 1)];
    const next = { ...record, status: nextStatus, updatedAt: new Date().toISOString() };
    setRecords((current) => current.map((item) => item.id === record.id ? next : item));
    if (selected?.id === record.id) setSelected(next);
    broadcast(`${record.title} moved to ${nextStatus.toLowerCase().replace("_", " ")}`);
  }

  function deleteRecord(record: WorkspaceRecord) {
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
        <button type="button" className="ghop-primary-action" onClick={() => { setEditing(null); setDialogOpen(true); }}>+ Add {entity}</button>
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
            <button type="button" className="ghop-row-action" onClick={() => advanceRecord(record)} disabled={record.status === "COMPLETED"}>{record.status === "COMPLETED" ? "Done" : "Advance"}</button>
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
            <form onSubmit={saveRecord}>
              <label className="ghop-dialog-field"><span>Title</span><input name="title" defaultValue={editing?.title ?? ""} required /></label>
              <label className="ghop-dialog-field"><span>Summary</span><textarea name="summary" defaultValue={editing?.summary ?? ""} rows={3} /></label>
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
          <dl><div><dt>Owner</dt><dd>{selected.owner}</dd></div><div><dt>Status</dt><dd>{selected.status.replace("_", " ")}</dd></div><div><dt>Priority</dt><dd>{selected.priority}</dd></div><div><dt>Due date</dt><dd>{selected.dueDate || "No date"}</dd></div></dl>
          <div className="ghop-detail-actions"><button type="button" onClick={() => { setEditing(selected); setDialogOpen(true); }}>Edit</button><button type="button" onClick={() => advanceRecord(selected)} disabled={selected.status === "COMPLETED"}>Advance status</button><button type="button" className="danger" onClick={() => deleteRecord(selected)}>Delete</button></div>
        </aside>
      ) : null}

      {toast ? <div className="ghop-toast" role="status">{toast}</div> : null}
    </>
  );
}
