"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { moduleRegistry } from "@/modules/registry";

type WorkspaceActivity = {
  id: string;
  module: string;
  moduleName: string;
  route: string;
  message: string;
  occurredAt: string;
};

function readActivity(): WorkspaceActivity[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem("ghop.workspace.activity") ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is WorkspaceActivity =>
      !!item &&
      typeof item === "object" &&
      typeof item.id === "string" &&
      typeof item.moduleName === "string" &&
      typeof item.route === "string" &&
      typeof item.message === "string" &&
      typeof item.occurredAt === "string",
    ).slice(0, 10);
  } catch {
    return [];
  }
}

export function PlatformToolbar() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activity, setActivity] = useState<WorkspaceActivity[]>([]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setActivity(readActivity()));
    function updateActivity() {
      setActivity(readActivity());
    }
    window.addEventListener("ghop:workspace-change", updateActivity);
    window.addEventListener("storage", updateActivity);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("ghop:workspace-change", updateActivity);
      window.removeEventListener("storage", updateActivity);
    };
  }, []);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotificationsOpen(false);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return moduleRegistry.slice(0, 8);
    return moduleRegistry.filter((item) =>
      [item.name, item.description, item.key, ...item.permissions]
        .some((value) => value.toLowerCase().includes(normalized)),
    ).slice(0, 10);
  }, [query]);

  return (
    <div className="ghop-toolbar-actions">
      <button type="button" className="ghop-toolbar-search" onClick={() => setSearchOpen(true)} aria-label="Search workspaces">
        <span aria-hidden="true">⌕</span>
        <span>Search workspaces</span>
        <kbd>Ctrl K</kbd>
      </button>
      <div className="ghop-notification-wrap">
        <button type="button" className="ghop-notification-button" onClick={() => setNotificationsOpen((open) => !open)} aria-expanded={notificationsOpen} aria-label="Open notifications">
          <span aria-hidden="true">●</span>{activity.length ? <span className="ghop-notification-count">{activity.length}</span> : null}
        </button>
        {notificationsOpen ? (
          <section className="ghop-notification-popover" aria-label="Notifications">
            <header><strong>Workspace activity</strong><button type="button" onClick={() => setNotificationsOpen(false)}>×</button></header>
            {activity.length ? activity.map((item) => (
              <Link href={item.route} key={item.id} onClick={() => setNotificationsOpen(false)}>
                <strong>{item.moduleName}</strong><span>{item.message}</span>
              </Link>
            )) : <p className="ghop-activity-empty">Activity from your local development workspaces will appear here.</p>}
          </section>
        ) : null}
      </div>

      {searchOpen ? (
        <div className="ghop-command-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}>
          <section className="ghop-command-dialog" role="dialog" aria-modal="true" aria-label="Search platform workspaces">
            <label>
              <span>Search the platform</span>
              <input autoFocus type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by workspace or permission" />
            </label>
            <div className="ghop-command-results" aria-live="polite">
              {results.length ? results.map((item) => (
                <Link href={item.route} key={item.key} onClick={() => setSearchOpen(false)}>
                  <span><strong>{item.name}</strong><small>{item.description}</small></span>
                  <b>{item.activation === "platform" ? "CORE" : "MODULE"}</b>
                </Link>
              )) : <p>No workspaces match “{query}”.</p>}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
