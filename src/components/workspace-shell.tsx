import Link from "next/link";
import type { ReactNode } from "react";
import { WorkspaceNavigation } from "@/components/workspace-navigation";
import { moduleRegistry, type ModuleKey } from "@/modules/registry";
import { ConnectivityStatus } from "@/components/connectivity-status";
import { PlatformToolbar } from "@/components/platform-toolbar";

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
      <a className="ghop-skip-link" href="#ghop-main">Skip to main content</a>
      <aside className="ghop-sidebar">
        <Link className="ghop-brand" href="/">
          <span className="ghop-brand-mark">G</span>
          <span><strong>GHOP</strong><small>Global Hospitality Operations</small></span>
        </Link>
        <div className="ghop-desktop-navigation">
          <WorkspaceNavigation activeModule={activeModule} />
        </div>
        <div className="ghop-sidebar-foot">
          <span>Modular platform foundation</span>
          <small>Operational data connections pending</small>
        </div>
      </aside>
      <main className="ghop-main" id="ghop-main" tabIndex={-1}>
        <header className="ghop-topbar">
          <div className="ghop-topbar-context">
            <span className="ghop-topbar-kicker">GLOBAL HOSPITALITY OPERATIONS PLATFORM</span>
            <strong>{active?.name ?? "Platform overview"}</strong>
          </div>
          <div className="ghop-topbar-actions">
            <ConnectivityStatus />
            <PlatformToolbar />
          </div>
          <details className="ghop-mobile-navigation">
            <summary aria-label="Browse platform workspaces">Browse workspaces</summary>
            <WorkspaceNavigation activeModule={activeModule} />
          </details>
        </header>
        <div className="ghop-content">{children}</div>
      </main>
    </div>
  );
}
