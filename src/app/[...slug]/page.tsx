import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkspaceShell } from "@/components/workspace-shell";
import { getModule, moduleRegistry } from "@/modules/registry";

export function generateStaticParams() {
  return moduleRegistry.map((module) => ({ slug: module.route.slice(1).split("/") }));
}

export default async function ModuleRoute({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const routePath = `/${slug.join("/")}`;
  const module = moduleRegistry.find((item) => item.route === routePath);
  if (!module) notFound();
  const dependencies = module.dependencies.map((key) => getModule(key)).filter(Boolean);
  return (
    <WorkspaceShell activeModule={module.key}>
      <section className={`ghop-workspace workspace--${module.design}`}>
        <span className="ghop-eyebrow">{module.design.replaceAll("-", " ").toUpperCase()} WORKSPACE</span>
        <h1>{module.name}</h1>
        <p className="ghop-workspace-description">{module.description}</p>
        <div className="ghop-workspace-meta">
          <span>{module.activation === "platform" ? "Core platform capability" : "Optional business module"}</span>
          <span>{module.businessTypes.length} supported business types</span>
        </div>
        <section className="ghop-workspace-panel">
          <span className="ghop-panel-label">WORKSPACE READINESS</span>
          <h2>Module entry point is available</h2>
          <p>This route is connected to the central module registry. The operational screens and transactions for this module are not yet enabled. They will be released only after the required data model, permissions, server-side validation, audit events and tests are in place.</p>
          <span className="ghop-readiness-pill">Operational workflows pending</span>
        </section>
        <section className="ghop-workspace-panel">
          <span className="ghop-panel-label">DEPENDENCY WORKSPACES</span>
          <h2>Required platform capabilities</h2>
          {dependencies.length ? <ul className="ghop-dependency-list">{dependencies.map((dependency) => dependency && <li key={dependency.key}><a href={dependency.route}>{dependency.name}</a><span>Required dependency</span></li>)}</ul> : <p>No module dependencies are declared in the current registry.</p>}
        </section>
        <section className="ghop-workspace-panel">
          <span className="ghop-panel-label">ACCESS CONTRACT</span>
          <h2>Permission identifiers</h2>
          <ul className="ghop-permission-list">{module.permissions.map((permission) => <li key={permission}><code>{permission}</code></li>)}</ul>
          <p>These identifiers are metadata only at this stage. They are not a substitute for server-side authorization.</p>
        </section>
        <Link className="ghop-back-link" href="/">← Return to platform overview</Link>
      </section>
    </WorkspaceShell>
  );
}
