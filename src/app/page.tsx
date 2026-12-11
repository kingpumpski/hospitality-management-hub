import Link from "next/link";
import { WorkspaceShell } from "@/components/workspace-shell";
import { OfflineModulePlanner } from "@/components/offline-module-planner";
import { moduleRegistry } from "@/modules/registry";

const groups = [
  { title: "Guest and property operations", keys: ["hotel-pms", "front-desk", "housekeeping", "laundry", "room-service", "crm", "property-admin"] },
  { title: "Food, beverage and service", keys: ["restaurant", "pos", "bar", "pub", "club", "cafeteria", "kitchen"] },
  { title: "Business management", keys: ["inventory", "procurement", "finance", "workforce", "events", "facilities", "food-safety"] },
  { title: "Platform and intelligence", keys: ["executive", "analytics", "workflow", "communications", "documents", "ai-assistant", "integrations", "saas-admin", "sustainability"] },
] as const;

export default function Home() {
  return (
    <WorkspaceShell>
      <section className="ghop-hero">
        <span className="ghop-eyebrow">PLATFORM FOUNDATION</span>
        <h1>One platform. Distinct hospitality workspaces.</h1>
        <p>Explore the capability areas registered for hotels, resorts, restaurants, bars, pubs, clubs, cafeterias, catering operations and multi-property groups.</p>
        <div className="ghop-status-row"><span className="ghop-status-dot" /> Architecture and module navigation foundation</div>
      </section>
      <section className="ghop-notice" aria-labelledby="foundation-status">
        <div><strong id="foundation-status">Implementation status</strong><p>These routes are working module entry points. Operational records, payments, approvals and other business transactions are not enabled until their authenticated services, database rules and workflows are implemented.</p></div>
        <span className="ghop-status-pill">Foundation stage</span>
      </section>
      <OfflineModulePlanner />
      {groups.map((group) => (
        <section className="ghop-module-group" key={group.title}>
          <div className="ghop-section-heading"><h2>{group.title}</h2><span>{group.keys.length} workspaces</span></div>
          <div className="ghop-module-grid">
            {group.keys.map((key) => {
              const item = moduleRegistry.find((manifest) => manifest.key === key);
              if (!item) return null;
              return <Link className={`ghop-module-card workspace--${item.design}`} href={item.route} key={item.key}>
                <span className="ghop-card-tag">{item.activation === "platform" ? "PLATFORM CAPABILITY" : "OPTIONAL MODULE"}</span>
                <strong>{item.name}</strong>
                <p>{item.description}</p>
                <span className="ghop-card-open">Open workspace <span aria-hidden="true">→</span></span>
              </Link>;
            })}
          </div>
        </section>
      ))}
    </WorkspaceShell>
  );
}
