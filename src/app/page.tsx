import Link from "next/link";
import { WorkspaceShell } from "@/components/workspace-shell";
import { OfflineModulePlanner } from "@/components/offline-module-planner";
import { ModuleDirectory } from "@/components/module-directory";

export default function Home() {
  return (
    <WorkspaceShell>
      <section className="ghop-hero">
        <span className="ghop-eyebrow">PLATFORM FOUNDATION</span>
        <h1>One platform. Distinct hospitality workspaces.</h1>
        <p>Explore the capability areas registered for hotels, resorts, restaurants, bars, pubs, clubs, cafeterias, catering operations and multi-property groups.</p>
        <div className="ghop-status-row"><span className="ghop-status-dot" /> Architecture and module navigation foundation</div>
        <Link className="ghop-signin-cta" href="/sign-in">Sign in to your workspace <span aria-hidden="true">→</span></Link>
      </section>
      <section className="ghop-notice" aria-labelledby="foundation-status">
        <div><strong id="foundation-status">Implementation status</strong><p>These routes are working module entry points. Operational records, payments, approvals and other business transactions are not enabled until their authenticated services, database rules and workflows are implemented.</p></div>
        <span className="ghop-status-pill">Foundation stage</span>
      </section>
      <OfflineModulePlanner />
      <ModuleDirectory />
    </WorkspaceShell>
  );
}
