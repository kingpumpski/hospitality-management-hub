import { moduleRegistry, type ModuleKey } from "./registry";
import { getWorkspaceWorkflows, type WorkflowReadiness } from "./workspace-blueprints";
import { permissionCatalog } from "../security/permission-catalog";

export type WorkflowStage =
  | "DRAFT" | "SUBMITTED" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED"
  | "PENDING_CONFIRMATION" | "CONFIRMED" | "IN_SERVICE" | "ASSIGNED"
  | "IN_PROGRESS" | "BLOCKED" | "COMPLETED" | "VERIFIED" | "FAILED"
  | "DELIVERED" | "RETRY_SCHEDULED" | "NO_SHOW" | "CANCELLED";

export interface OperationalWorkflowDefinition {
  id: string;
  module: ModuleKey;
  key: string;
  title: string;
  purpose: string;
  readiness: WorkflowReadiness;
  requiredModules: readonly ModuleKey[];
  stages: readonly WorkflowStage[];
  viewPermission: string;
  startPermission: string;
  executePermission: string;
  approvalPermission?: string;
  requiresMakerChecker: boolean;
  emittedEvents: readonly string[];
  prerequisite?: string;
}

const approvalModules = new Set<ModuleKey>([
  "procurement", "finance", "workflow", "documents", "saas-admin", "integrations",
]);
const operationalStages: readonly WorkflowStage[] = [
  "DRAFT", "SUBMITTED", "ASSIGNED", "IN_PROGRESS", "BLOCKED", "COMPLETED", "CANCELLED",
];
const approvalStages: readonly WorkflowStage[] = [
  "DRAFT", "SUBMITTED", "PENDING_APPROVAL", "APPROVED", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELLED",
];
const guestStages: readonly WorkflowStage[] = [
  "DRAFT", "PENDING_CONFIRMATION", "CONFIRMED", "IN_SERVICE", "COMPLETED", "NO_SHOW", "CANCELLED",
];
const deliveryStages: readonly WorkflowStage[] = [
  "DRAFT", "SUBMITTED", "IN_PROGRESS", "DELIVERED", "FAILED", "RETRY_SCHEDULED", "CANCELLED",
];
const reportingStages: readonly WorkflowStage[] = [
  "DRAFT", "SUBMITTED", "IN_PROGRESS", "COMPLETED", "FAILED", "CANCELLED",
];

function stagesFor(module: ModuleKey, key: string): readonly WorkflowStage[] {
  if (module === "communications" || key.includes("delivery")) return deliveryStages;
  if (module === "analytics" || module === "ai-assistant" || key.includes("report") || key.includes("forecast")) return reportingStages;
  if (approvalModules.has(module) || /approval|quotation|purchase|invoice|journal|period|retention|review|plans|metering|corrective|recall/.test(key)) return approvalStages;
  if (["hotel-pms", "front-desk", "restaurant", "club", "events", "crm", "room-service"].includes(module)) return guestStages;
  return operationalStages;
}

function permissionFor(module: ModuleKey, action: RegExp): string | undefined {
  const manifest = moduleRegistry.find((candidate) => candidate.key === module);
  const modulePermissions = permissionCatalog.filter((permission) => permission.module === module).map((permission) => permission.code);
  return modulePermissions.find((code) => action.test(code)) ?? manifest?.permissions[0];
}

const definitions: OperationalWorkflowDefinition[] = moduleRegistry.flatMap((manifest) =>
  getWorkspaceWorkflows(manifest.key).map((workflow) => {
    const requiresMakerChecker = approvalModules.has(manifest.key) ||
      /approval|quotation|purchase|invoice|journal|period|retention|review|membership|corrective|recall|refund|settlement/.test(workflow.key);
    const viewPermission = manifest.permissions.find((code) => /\.view$/.test(code)) ?? manifest.permissions[0];
    const startPermission = permissionFor(manifest.key, /\.(create|manage|submit|assign)$|\.(order\.create|tasks\.create)$/);
    const executePermission = permissionFor(manifest.key, /\.(execute|complete|manage|approve|dispatch|post|inspect)$|\.manage$/) ?? startPermission;
    const id = `${manifest.key}.${workflow.key}`;
    return {
      id,
      module: manifest.key,
      key: workflow.key,
      title: workflow.title,
      purpose: workflow.purpose,
      readiness: workflow.readiness,
      requiredModules: manifest.dependencies,
      stages: stagesFor(manifest.key, workflow.key),
      viewPermission,
      startPermission: startPermission ?? viewPermission,
      executePermission: executePermission ?? startPermission ?? viewPermission,
      ...(requiresMakerChecker ? { approvalPermission: "workflow.approval.approve" } : {}),
      requiresMakerChecker,
      emittedEvents: [
        `workflow.${manifest.key}.${workflow.key}.started`,
        `workflow.${manifest.key}.${workflow.key}.completed`,
      ],
      ...(workflow.prerequisite ? { prerequisite: workflow.prerequisite } : {}),
    };
  }),
);

export const operationalWorkflows: readonly OperationalWorkflowDefinition[] = definitions;

export function getOperationalWorkflows(module: ModuleKey): readonly OperationalWorkflowDefinition[] {
  return operationalWorkflows.filter((workflow) => workflow.module === module);
}

export function getOperationalWorkflow(id: string): OperationalWorkflowDefinition | undefined {
  return operationalWorkflows.find((workflow) => workflow.id === id);
}

export function validateOperationalWorkflowCatalog(): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const manifest of moduleRegistry) {
    const moduleWorkflows = getOperationalWorkflows(manifest.key);
    if (moduleWorkflows.length !== getWorkspaceWorkflows(manifest.key).length || moduleWorkflows.length === 0) {
      errors.push(`Workflow coverage mismatch for module ${manifest.key}`);
    }
  }
  for (const workflow of operationalWorkflows) {
    if (ids.has(workflow.id)) errors.push(`Duplicate workflow id: ${workflow.id}`);
    ids.add(workflow.id);
    for (const dependency of workflow.requiredModules) {
      if (!moduleRegistry.some((manifest) => manifest.key === dependency)) {
        errors.push(`Unknown workflow dependency: ${workflow.id} -> ${dependency}`);
      }
    }
    for (const permission of [workflow.viewPermission, workflow.startPermission, workflow.executePermission, workflow.approvalPermission].filter(Boolean)) {
      if (!permissionCatalog.some((candidate) => candidate.code === permission)) {
        errors.push(`Unknown workflow permission: ${workflow.id} -> ${permission}`);
      }
    }
    if (workflow.requiresMakerChecker && (!workflow.approvalPermission || workflow.approvalPermission === workflow.executePermission)) {
      errors.push(`Maker-checker workflow lacks independent approval permission: ${workflow.id}`);
    }
    if (!workflow.stages.includes("COMPLETED") && !workflow.stages.includes("DELIVERED")) {
      errors.push(`Workflow has no successful terminal stage: ${workflow.id}`);
    }
  }
  return errors;
}

export function getOperationalWorkflowSummary() {
  return {
    modules: moduleRegistry.length,
    workflows: operationalWorkflows.length,
    makerCheckerWorkflows: operationalWorkflows.filter((workflow) => workflow.requiresMakerChecker).length,
    integrationPending: operationalWorkflows.filter((workflow) => workflow.readiness === "integration_pending").length,
  };
}
