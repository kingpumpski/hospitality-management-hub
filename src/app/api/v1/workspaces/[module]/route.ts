import { NextResponse } from "next/server";
import { getModule } from "@/modules/registry";
import { getOperationalWorkflows } from "@/modules/operational-workflows";
import { getEventsConsumedBy, getEventsOwnedBy } from "@/modules/integration-contracts";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ module: string }> },
) {
  const { module: moduleKey } = await params;
  const manifest = getModule(moduleKey as Parameters<typeof getModule>[0]);
  if (!manifest) {
    return NextResponse.json({ error: "workspace_not_found" }, { status: 404 });
  }

  const workflows = getOperationalWorkflows(manifest.key);
  const publishedEvents = getEventsOwnedBy(manifest.key);
  const consumedEvents = getEventsConsumedBy(manifest.key);

  return NextResponse.json({
    key: manifest.key,
    name: manifest.name,
    route: manifest.route,
    design: manifest.design,
    activation: manifest.activation,
    businessTypes: manifest.businessTypes,
    dependencies: manifest.dependencies,
    permissions: manifest.permissions,
    workflows,
    workflowSummary: {
      total: workflows.length,
      makerChecker: workflows.filter((workflow) => workflow.requiresMakerChecker).length,
      integrationPending: workflows.filter((workflow) => workflow.readiness === "integration_pending").length,
    },
    events: {
      publishes: publishedEvents.map(({ type, version, consumers, classification }) => ({
        type, version, consumers, classification,
      })),
      consumes: consumedEvents.map(({ type, version, owner, classification }) => ({
        type, version, owner, classification,
      })),
    },
    operationalState: "not_enabled",
    dataAccess: "authenticated_service_required",
  });
}
