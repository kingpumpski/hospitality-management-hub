import Link from "next/link";
import type { ModuleKey } from "@/modules/registry";
import { getWorkflowReadinessSummary, getWorkspaceWorkflows } from "@/modules/workspace-blueprints";

const readinessLabel = {
  policy_ready: "Domain policy implemented",
  foundation: "Foundation in progress",
  integration_pending: "Integration required",
} as const;

export function ModuleOperationalWorkspace({
  moduleKey,
  dependencies,
}: {
  moduleKey: ModuleKey;
  dependencies: Array<{ key: ModuleKey; name: string; route: string }>;
}) {
  const workflows = getWorkspaceWorkflows(moduleKey);
  const summary = getWorkflowReadinessSummary(moduleKey);

  return (
    <div className="ghop-module-operational">
      <section className="ghop-workspace-panel" aria-labelledby="workflow-summary-title">
        <div className="ghop-page-toolbar">
          <div>
            <span className="ghop-panel-label">OPERATIONAL WORKFLOW REGISTER</span>
            <h2 id="workflow-summary-title">Module capability map</h2>
            <p>Each workflow shows its current engineering readiness and the integration needed before live transactions can be enabled.</p>
          </div>
          <span className="ghop-readiness-pill">{summary.policyReady} of {summary.total} policy foundations ready</span>
        </div>
        <div className="ghop-workflow-summary" aria-label="Workflow readiness totals">
          <div><strong>{summary.policyReady}</strong><span>Policy ready</span></div>
          <div><strong>{summary.foundation}</strong><span>Foundation work</span></div>
          <div><strong>{summary.integrationPending}</strong><span>Integration pending</span></div>
        </div>
      </section>

      <section className="ghop-workflow-grid" aria-label="Module operational sections">
        {workflows.map((workflow, index) => (
          <article className="ghop-workflow-card" key={workflow.key}>
            <div className="ghop-workflow-card-heading">
              <span className="ghop-workflow-index">{String(index + 1).padStart(2, "0")}</span>
              <span className={`ghop-workflow-status ghop-workflow-status--${workflow.readiness}`}>{readinessLabel[workflow.readiness]}</span>
            </div>
            <h2>{workflow.title}</h2>
            <p>{workflow.purpose}</p>
            {workflow.prerequisite ? (
              <div className="ghop-workflow-prerequisite">
                <strong>Next engineering dependency</strong>
                <span>{workflow.prerequisite}</span>
              </div>
            ) : null}
          </article>
        ))}
      </section>

      <section className="ghop-workspace-panel">
        <span className="ghop-panel-label">DEPENDENCY WORKSPACES</span>
        <h2>Related modules</h2>
        {dependencies.length ? (
          <ul className="ghop-dependency-list">
            {dependencies.map((dependency) => (
              <li key={dependency.key}>
                <Link href={dependency.route}>{dependency.name}</Link>
                <span>Required dependency</span>
              </li>
            ))}
          </ul>
        ) : <p>No module dependencies are declared in the current registry.</p>}
      </section>

      <p className="ghop-operational-disclaimer">
        Readiness is an engineering status, not a claim that live transactions are enabled. This workspace does not create or modify business records. Live actions require authenticated server-side authorization, tenant-scoped persistence, audit logging and the relevant provider integrations.
      </p>
    </div>
  );
}
