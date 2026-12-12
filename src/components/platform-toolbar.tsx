"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { moduleRegistry } from "@/modules/registry";

export function PlatformToolbar() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [query, setQuery] = useState("");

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
          <span aria-hidden="true">●</span><span className="ghop-notification-count">3</span>
        </button>
        {notificationsOpen ? (
          <section className="ghop-notification-popover" aria-label="Notifications">
            <header><strong>Notifications</strong><button type="button" onClick={() => setNotificationsOpen(false)}>×</button></header>
            <Link href="/housekeeping" onClick={() => setNotificationsOpen(false)}><strong>Room board update</strong><span>18 rooms need attention</span></Link>
            <Link href="/procurement" onClick={() => setNotificationsOpen(false)}><strong>Approval awaiting review</strong><span>Purchase request PR-1042</span></Link>
            <Link href="/front-desk" onClick={() => setNotificationsOpen(false)}><strong>Arrival window</strong><span>12 guests expected this afternoon</span></Link>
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
