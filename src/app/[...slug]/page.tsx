import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace-shell";
import { OperationalWorkspace } from "@/components/operational-workspace";
import { ModuleWorkspace } from "@/components/module-workspace";
import { getModule, getModuleByRoute, moduleRegistry } from "@/modules/registry";

export function generateStaticParams() {
  return moduleRegistry.map((manifest) => ({ slug: manifest.route.slice(1).split("/") }));
}

export default async function ModuleRoute({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const routePath = `/${slug.join("/")}`;
  const moduleManifest = getModuleByRoute(routePath);
  if (!moduleManifest) notFound();
  const dependencies = moduleManifest.dependencies.map((key) => getModule(key)).filter(Boolean);
  if (moduleManifest.key === "hotel-pms" || moduleManifest.key === "housekeeping") {
    return (
      <WorkspaceShell activeModule={moduleManifest.key}>
        <section className={`ghop-workspace workspace--${moduleManifest.design} workspace-key--${moduleManifest.key}`}>
          <span className="ghop-eyebrow">{moduleManifest.design.replaceAll("-", " ").toUpperCase()} WORKSPACE</span>
          <h1>{moduleManifest.name}</h1>
          <p className="ghop-workspace-description">{moduleManifest.description}</p>
          <div className="ghop-workspace-meta">
            <span>Authenticated operational workspace</span>
            <span>{moduleManifest.businessTypes.length} supported business types</span>
          </div>
          <OperationalWorkspace kind={moduleManifest.key} />
          <section className="ghop-local-drafts">
            <span className="ghop-panel-label">LOCAL DEVELOPMENT DRAFTS</span>
            <h2>{moduleManifest.key === "hotel-pms" ? "Reservation drafts" : "Housekeeping task drafts"}</h2>
            <p>These browser-local drafts help exercise module forms while write APIs are being implemented. They do not update the authenticated room board.</p>
            <ModuleWorkspace manifest={moduleManifest} />
          </section>
          <Link className="ghop-back-link" href="/">← Return to platform overview</Link>
        </section>
      </WorkspaceShell>
    );
  }
  return (
    <WorkspaceShell activeModule={moduleManifest.key}>
      <section className={`ghop-workspace workspace--${moduleManifest.design} workspace-key--${moduleManifest.key}`}>
        <span className="ghop-eyebrow">{moduleManifest.design.replaceAll("-", " ").toUpperCase()} WORKSPACE</span>
        <h1>{moduleManifest.name}</h1>
        <p className="ghop-workspace-description">{moduleManifest.description}</p>
        <div className="ghop-workspace-meta">
          <span>{moduleManifest.activation === "platform" ? "Core platform capability" : "Optional business module"}</span>
          <span>{moduleManifest.businessTypes.length} supported business types</span>
        </div>
        <ModuleWorkspace manifest={moduleManifest} />
        <section className="ghop-workspace-panel">
          <span className="ghop-panel-label">DEPENDENCY WORKSPACES</span>
          <h2>Required platform capabilities</h2>
          {dependencies.length ? <ul className="ghop-dependency-list">{dependencies.map((dependency) => dependency && <li key={dependency.key}><Link href={dependency.route}>{dependency.name}</Link><span>Required dependency</span></li>)}</ul> : <p>No module dependencies are declared in the current registry.</p>}
        </section>
        <section className="ghop-workspace-panel">
          <span className="ghop-panel-label">ACCESS CONTRACT</span>
          <h2>Permission identifiers</h2>
          <ul className="ghop-permission-list">{moduleManifest.permissions.map((permission) => <li key={permission}><code>{permission}</code></li>)}</ul>
          <p>These identifiers are metadata only at this stage. They are not a substitute for server-side authorization.</p>
        </section>
        <Link className="ghop-back-link" href="/">← Return to platform overview</Link>
      </section>
    </WorkspaceShell>
  );
}
