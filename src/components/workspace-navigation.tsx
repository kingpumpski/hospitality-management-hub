"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { moduleRegistry, searchModules, type ModuleKey } from "@/modules/registry";

export function WorkspaceNavigation({ activeModule }: { activeModule?: ModuleKey }) {
  const [query, setQuery] = useState("");
  const modules = useMemo(() => searchModules(query, moduleRegistry), [query]);

  return (
    <nav className="ghop-nav" aria-label="Platform navigation">
      <Link
        className={!activeModule ? "ghop-nav-link active" : "ghop-nav-link"}
        href="/"
        aria-current={!activeModule ? "page" : undefined}
      >
        Platform overview
      </Link>
      <div className="ghop-nav-heading">
        <label className="ghop-nav-search">
          <span>Find a workspace</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search modules…"
            aria-label="Search workspaces"
          />
        </label>
        <span className="ghop-nav-count" aria-live="polite">
          {modules.length} of {moduleRegistry.length}
        </span>
      </div>
      {modules.length === 0 ? (
        <p className="ghop-nav-empty" role="status">
          No workspaces match “{query}”. Try another term.
        </p>
      ) : (
        modules.map((item) => (
          <Link
            className={activeModule === item.key ? "ghop-nav-link active" : "ghop-nav-link"}
            href={item.route}
            key={item.key}
            aria-current={activeModule === item.key ? "page" : undefined}
          >
            <span>{item.name}</span>
            <small>{item.activation === "platform" ? "Core" : "Module"}</small>
          </Link>
        ))
      )}
      {query ? (
        <button className="ghop-nav-clear" type="button" onClick={() => setQuery("")}>
          Clear search
        </button>
      ) : null}
    </nav>
  );
}
