import Link from "next/link";
import type { ReactNode } from "react";
import { moduleRegistry, type ModuleKey } from "@/modules/registry";

export function WorkspaceShell({
  children,
  activeModule,
}: {
  children: ReactNode;
  activeModule?: ModuleKey;
}) {
  const active = moduleRegistry.find((item) => item.key === activeModule);
  return (
    <div className="ghop-shell">
      <aside className="ghop-sidebar">
        <Link className="ghop-brand" href="/">
          <span className="ghop-brand-mark">G</span>
          <span><strong>GHOP</strong><small>Global Hospitality Operations</small></span>
        </Link>
        <nav className="ghop-nav" aria-label="Platform navigation">
          <Link className={!activeModule ? "ghop-nav-link active" : "ghop-nav-link"} href="/">Platform overview</Link>
          <p className="ghop-nav-label">Workspaces</p>
          {moduleRegistry.map((item) => (
            <Link
              className={activeModule === item.key ? "ghop-nav-link active" : "ghop-nav-link"}
              href={item.route}
              key={item.key}
              aria-current={activeModule === item.key ? "page" : undefined}
            >
              <span>{item.name}</span>
              <small>{item.activation === "platform" ? "Core" : "Module"}</small>
            </Link>
          ))}
        </nav>
        <div className="ghop-sidebar-foot">
          <span>Modular platform foundation</span>
          <small>Operational data connections pending</small>
        </div>
      </aside>
      <main className="ghop-main">
        <header className="ghop-topbar">
          <div><span className="ghop-topbar-kicker">GLOBAL HOSPITALITY OPERATIONS PLATFORM</span><strong>{active?.name ?? "Platform overview"}</strong></div>
          <Link className="ghop-home-link" href="/">Overview</Link>
        </header>
        <div className="ghop-content">{children}</div>
      </main>
    </div>
  );
}
