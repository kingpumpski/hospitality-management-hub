import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace-shell";
import { OperationalWorkspace } from "@/components/operational-workspace";
import { ModuleOperationalWorkspace } from "@/components/module-operational-workspace";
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
            <p>Browser-local drafts are provided for form exploration only. They do not create reservations, change room status or replace the authenticated operational APIs.</p>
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
        <ModuleOperationalWorkspace moduleKey={moduleManifest.key} dependencies={dependencies.filter((dependency): dependency is NonNullable<typeof dependency> => Boolean(dependency)).map((dependency) => ({ key: dependency.key, name: dependency.name, route: dependency.route }))} />
        <section className="ghop-local-drafts">
          <span className="ghop-panel-label">LOCAL DEVELOPMENT DRAFTS</span>
          <h2>Workspace form sandbox</h2>
          <p>These browser-local records demonstrate module-specific form layouts. They are not persisted to the platform database and are not live operational transactions.</p>
          <ModuleWorkspace manifest={moduleManifest} />
        </section>
        <Link className="ghop-back-link" href="/">← Return to platform overview</Link>
      </section>
    </WorkspaceShell>
  );
}
