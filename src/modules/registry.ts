export type BusinessType =
  | "HOTEL" | "RESORT" | "RESTAURANT" | "BAR" | "PUB" | "CLUB"
  | "CAFETERIA" | "CATERING" | "EVENT_VENUE" | "MULTI_PROPERTY";

export type ModuleKey =
  | "executive" | "property-admin" | "restaurant" | "pos" | "bar" | "pub"
  | "club" | "cafeteria" | "hotel-pms" | "front-desk" | "housekeeping"
  | "laundry" | "room-service" | "kitchen" | "inventory" | "procurement"
  | "finance" | "workforce" | "crm" | "events" | "facilities"
  | "food-safety" | "workflow" | "communications" | "documents"
  | "analytics" | "ai-assistant" | "integrations" | "saas-admin" | "sustainability";

export type ModuleDesignProfile =
  | "executive-canvas" | "configuration-studio" | "floor-plan"
  | "touch-pos" | "tab-control" | "hybrid-service" | "guest-list"
  | "queue-board" | "reservation-tape" | "reception-desk"
  | "room-status-board" | "batch-tracker" | "dispatch-board"
  | "kitchen-tickets" | "stock-ledger" | "procurement-pipeline"
  | "finance-ledger" | "people-calendar" | "guest-360"
  | "event-planner" | "asset-health" | "compliance-register"
  | "workflow-designer" | "communications-inbox" | "document-register"
  | "analytics-workbench" | "evidence-copilot" | "integration-console"
  | "saas-control-plane" | "sustainability-scorecard";

export interface ModuleManifest {
  key: ModuleKey;
  name: string;
  description: string;
  route: `/${string}`;
  design: ModuleDesignProfile;
  businessTypes: readonly BusinessType[];
  dependencies: readonly ModuleKey[];
  permissions: readonly string[];
  activation: "optional" | "platform";
}

const hospitality: readonly BusinessType[] = [
  "HOTEL", "RESORT", "RESTAURANT", "BAR", "PUB", "CLUB",
  "CAFETERIA", "CATERING", "EVENT_VENUE", "MULTI_PROPERTY",
];

export const moduleRegistry: readonly ModuleManifest[] = [
  { key: "executive", name: "Executive command centre", description: "Cross-property performance, exceptions and decision support.", route: "/executive", design: "executive-canvas", businessTypes: hospitality, dependencies: ["analytics"], permissions: ["executive.view","executive.exceptions.view","executive.decisions.create","executive.decisions.approve","executive.export","executive.dashboard.view"], activation: "optional" },
  { key: "property-admin", name: "Property administration", description: "Organization, property, outlet, department and terminal configuration.", route: "/admin/properties", design: "configuration-studio", businessTypes: hospitality, dependencies: [], permissions: ["property.view","property.create","property.update","property.archive","property.departments.manage","property.outlets.manage","property.terminals.manage","property.settings.manage","organization.membership.view","organization.roles.view","organization.roles.manage","property.manage"], activation: "platform" },
  { key: "restaurant", name: "Restaurant", description: "Floor plans, tables, reservations, seating and service sessions.", route: "/restaurant", design: "floor-plan", businessTypes: ["RESTAURANT", "HOTEL", "RESORT", "PUB", "CLUB"], dependencies: ["pos", "crm"], permissions: ["restaurant.view","restaurant.floor.manage","restaurant.reservation.manage","restaurant.service.manage","restaurant.table.assign","restaurant.discount.approve"], activation: "optional" },
  { key: "pos", name: "POS and orders", description: "Touch-first order entry, payments, receipts and service routing.", route: "/pos", design: "touch-pos", businessTypes: hospitality, dependencies: [], permissions: ["pos.order.view","pos.order.create","pos.order.update","pos.order.discount.apply","pos.order.void","pos.order.refund","pos.order.close","pos.cash.open","pos.cash.close"], activation: "optional" },
  { key: "bar", name: "Bar", description: "Tabs, drink rounds, measured pours and beverage stock control.", route: "/bar", design: "tab-control", businessTypes: ["BAR", "PUB", "CLUB", "HOTEL", "RESORT"], dependencies: ["pos", "inventory"], permissions: ["bar.view","bar.tabs.manage","bar.stock.view","bar.stock.adjust","bar.service.manage"], activation: "optional" },
  { key: "pub", name: "Pub", description: "Combined food and beverage service with kitchen and bar routing.", route: "/pub", design: "hybrid-service", businessTypes: ["PUB"], dependencies: ["pos", "kitchen", "inventory"], permissions: ["pub.view","pub.service.manage","pub.tabs.manage"], activation: "optional" },
  { key: "club", name: "Club", description: "Guest lists, entry, VIP bookings, memberships and event service.", route: "/club", design: "guest-list", businessTypes: ["CLUB"], dependencies: ["pos", "crm", "events"], permissions: ["club.view","club.entry.manage","club.membership.manage","club.vip.manage"], activation: "optional" },
  { key: "cafeteria", name: "Cafeteria", description: "Queue tickets, meal plans, batch production and pickup.", route: "/cafeteria", design: "queue-board", businessTypes: ["CAFETERIA", "CATERING", "HOTEL"], dependencies: ["pos", "kitchen"], permissions: ["cafeteria.view","cafeteria.queue.manage","cafeteria.mealplan.manage","cafeteria.production.manage"], activation: "optional" },
  { key: "hotel-pms", name: "Hotel PMS", description: "Room inventory, rates, reservations, stays and guest folios.", route: "/hotel", design: "reservation-tape", businessTypes: ["HOTEL", "RESORT", "MULTI_PROPERTY"], dependencies: ["crm"], permissions: ["hotel.pms.rooms.view","hotel.reservation.view","hotel.reservation.create","hotel.reservation.update","hotel.reservation.cancel","hotel.reservation.assign","hotel.rate.view","hotel.rate.manage","hotel.folio.view","hotel.folio.post","hotel.folio.adjust","hotel.pms.manage","pms.rooms.view"], activation: "optional" },
  { key: "front-desk", name: "Front desk", description: "Arrivals, check-in/out, room assignment and guest requests.", route: "/front-desk", design: "reception-desk", businessTypes: ["HOTEL", "RESORT"], dependencies: ["hotel-pms"], permissions: ["frontdesk.view","frontdesk.checkin.execute","frontdesk.checkout.execute","frontdesk.room.assign","frontdesk.guest.request.manage","hotel.frontdesk.manage"], activation: "optional" },
  { key: "housekeeping", name: "Housekeeping", description: "Cleaning assignments, inspections and room readiness.", route: "/housekeeping", design: "room-status-board", businessTypes: ["HOTEL", "RESORT"], dependencies: ["hotel-pms", "workforce"], permissions: ["housekeeping.rooms.view","housekeeping.tasks.view","housekeeping.tasks.create","housekeeping.tasks.assign","housekeeping.tasks.execute","housekeeping.tasks.inspect","housekeeping.linen.manage"], activation: "optional" },
  { key: "laundry", name: "Laundry", description: "Linen registers, laundry batches and loss tracking.", route: "/laundry", design: "batch-tracker", businessTypes: ["HOTEL", "RESORT", "CATERING"], dependencies: ["inventory"], permissions: ["laundry.view","laundry.manage","laundry.batch.create","laundry.batch.update","laundry.dispatch.manage"], activation: "optional" },
  { key: "room-service", name: "Room service", description: "Guest requests, order dispatch, delivery and folio posting.", route: "/room-service", design: "dispatch-board", businessTypes: ["HOTEL", "RESORT"], dependencies: ["hotel-pms", "pos"], permissions: ["roomservice.view","roomservice.dispatch","roomservice.deliver","roomservice.folio.post"], activation: "optional" },
  { key: "kitchen", name: "Kitchen and production", description: "Kitchen tickets, recipes, batch production and quality checks.", route: "/kitchen", design: "kitchen-tickets", businessTypes: hospitality, dependencies: ["inventory"], permissions: ["kitchen.view","kitchen.production.manage","kitchen.ticket.accept","kitchen.ticket.complete","kitchen.recipe.manage","kitchen.quality.check"], activation: "optional" },
  { key: "inventory", name: "Inventory", description: "Stock locations, lots, expiry, movements and valuation.", route: "/inventory", design: "stock-ledger", businessTypes: hospitality, dependencies: [], permissions: ["inventory.stock.view","inventory.stock.create","inventory.stock.update","inventory.stock.adjust","inventory.stock.transfer","inventory.stock.count","inventory.stock.approve","inventory.cost.view"], activation: "optional" },
  { key: "procurement", name: "Procurement", description: "Suppliers, requisitions, quotations, orders and invoice matching.", route: "/procurement", design: "procurement-pipeline", businessTypes: hospitality, dependencies: ["inventory", "workflow"], permissions: ["procurement.view","procurement.supplier.manage","procurement.requisition.create","procurement.requisition.approve","procurement.purchaseorder.create","procurement.purchaseorder.approve","procurement.receipt.create","procurement.invoice.match","procurement.manage"], activation: "optional" },
  { key: "finance", name: "Finance", description: "General ledger, AP/AR, cash, budgets and reconciliation.", route: "/finance", design: "finance-ledger", businessTypes: hospitality, dependencies: ["pos"], permissions: ["finance.ledger.view","finance.journal.create","finance.journal.approve","finance.payment.receive","finance.payment.refund","finance.cash.reconcile","finance.period.close","finance.report.export","finance.budget.manage"], activation: "optional" },
  { key: "workforce", name: "Workforce", description: "Employee lifecycle, attendance, rosters, leave and training.", route: "/workforce", design: "people-calendar", businessTypes: hospitality, dependencies: [], permissions: ["workforce.employee.view","workforce.employee.manage","workforce.shift.view","workforce.shift.manage","workforce.attendance.manage","workforce.leave.approve","workforce.payroll.view","workforce.payroll.manage","hr.employee.view"], activation: "optional" },
  { key: "crm", name: "CRM and guest experience", description: "Guest profiles, consent, loyalty, complaints and interactions.", route: "/crm", design: "guest-360", businessTypes: hospitality, dependencies: [], permissions: ["crm.guest.view","crm.guest.manage","crm.consent.manage","crm.loyalty.manage","crm.complaint.manage","crm.campaign.manage"], activation: "optional" },
  { key: "events", name: "Events and catering", description: "Enquiries, venue planning, quotations and event profitability.", route: "/events", design: "event-planner", businessTypes: ["HOTEL", "RESORT", "CATERING", "EVENT_VENUE", "CLUB"], dependencies: ["pos", "inventory", "workforce"], permissions: ["events.view","events.enquiry.manage","events.quotation.create","events.booking.manage","events.runofshow.manage","events.profitability.view","events.manage"], activation: "optional" },
  { key: "facilities", name: "Facilities and maintenance", description: "Assets, preventive work, corrective work orders and downtime.", route: "/facilities", design: "asset-health", businessTypes: hospitality, dependencies: ["inventory"], permissions: ["facilities.view","facilities.asset.manage","facilities.workorder.create","facilities.workorder.assign","facilities.workorder.execute","facilities.workorder.approve","facilities.preventive.manage","facilities.workorder.manage"], activation: "optional" },
  { key: "food-safety", name: "Food safety and compliance", description: "HACCP evidence, temperatures, allergens, recalls and corrective actions.", route: "/food-safety", design: "compliance-register", businessTypes: hospitality, dependencies: ["kitchen"], permissions: ["compliance.records.view","compliance.records.manage","compliance.temperature.record","compliance.corrective.create","compliance.corrective.verify","compliance.recall.manage","compliance.audit.export"], activation: "optional" },
  { key: "workflow", name: "Workflow and approvals", description: "Versioned workflows, maker-checker, delegation and escalation.", route: "/workflow", design: "workflow-designer", businessTypes: hospitality, dependencies: [], permissions: ["workflow.definition.view","workflow.definition.manage","workflow.approval.view","workflow.approval.submit","workflow.approval.approve","workflow.approval.reject","workflow.delegation.manage","workflow.escalation.manage","workflow.execution.emit"], activation: "platform" },
  { key: "communications", name: "Communications", description: "In-app notifications, delivery tracking and internal messaging.", route: "/communications", design: "communications-inbox", businessTypes: hospitality, dependencies: [], permissions: ["communications.view","communications.send","communications.message.manage","communications.channel.manage","communications.delivery.view"], activation: "platform" },
  { key: "documents", name: "Documents", description: "Secure document metadata, review, retention and audit exports.", route: "/documents", design: "document-register", businessTypes: hospitality, dependencies: [], permissions: ["documents.view","documents.upload","documents.update","documents.approve","documents.export","documents.retention.manage"], activation: "platform" },
  { key: "analytics", name: "Analytics and reporting", description: "Governed KPIs, report builder, drill-through and scheduled delivery.", route: "/analytics", design: "analytics-workbench", businessTypes: hospitality, dependencies: [], permissions: ["analytics.report.view","analytics.report.create","analytics.report.export","analytics.report.schedule","analytics.metric.manage"], activation: "optional" },
  { key: "ai-assistant", name: "AI decision support", description: "Permission-filtered forecasts, anomaly explanations and recommendations.", route: "/ai", design: "evidence-copilot", businessTypes: hospitality, dependencies: ["analytics"], permissions: ["ai.insights.view","ai.forecast.view","ai.recommendation.review","ai.action.approve"], activation: "optional" },
  { key: "integrations", name: "Integrations and devices", description: "Provider adapters, webhooks, terminals, printers and integration health.", route: "/integrations", design: "integration-console", businessTypes: hospitality, dependencies: [], permissions: ["integrations.view","integrations.manage","integrations.webhook.manage","integrations.device.manage","integrations.credential.rotate"], activation: "platform" },
  { key: "saas-admin", name: "SaaS and franchise administration", description: "Plans, metering, entitlements and franchise controls.", route: "/platform", design: "saas-control-plane", businessTypes: ["MULTI_PROPERTY"], dependencies: [], permissions: ["platform.tenant.view","platform.tenant.manage","platform.plan.manage","platform.entitlement.manage","platform.usage.view","platform.support.session.approve"], activation: "platform" },
  { key: "sustainability", name: "Sustainability", description: "Food waste, energy, water and resource efficiency reporting.", route: "/sustainability", design: "sustainability-scorecard", businessTypes: hospitality, dependencies: ["analytics"], permissions: ["sustainability.report.view","sustainability.waste.record","sustainability.utility.record","sustainability.target.manage","sustainability.report.export"], activation: "optional" },
] as const;

export function getModule(key: ModuleKey): ModuleManifest | undefined {
  return moduleRegistry.find((manifest) => manifest.key === key);
}

export function getModuleByRoute(route: string): ModuleManifest | undefined {
  const normalized = route.replace(/[/]+$/, "") || "/";
  return moduleRegistry.find((manifest) => manifest.route === normalized);
}

export interface ModuleDependencyValidation {
  valid: boolean;
  missing: Array<{ module: ModuleKey; dependency: ModuleKey }>;
  unknown: string[];
  duplicates: ModuleKey[];
}

/** Validate a requested activation set without silently enabling dependencies. */
export function validateModuleDependencies(
  enabled: readonly ModuleKey[],
): ModuleDependencyValidation {
  const known = new Set(moduleRegistry.map((manifest) => manifest.key));
  const enabledSet = new Set(enabled);
  const duplicates = enabled.filter((key, index) => enabled.indexOf(key) !== index);
  const unknown = [...new Set(enabled.filter((key) => !known.has(key)))];
  const missing = moduleRegistry.flatMap((manifest) =>
    enabledSet.has(manifest.key)
      ? manifest.dependencies
          .filter((dependency) => !enabledSet.has(dependency))
          .map((dependency) => ({ module: manifest.key, dependency }))
      : [],
  );
  return { valid: missing.length === 0 && unknown.length === 0 && duplicates.length === 0, missing, unknown, duplicates };
}

/** Return the transitive dependency closure in deterministic dependency-first order. */
export function resolveModuleDependencies(requested: readonly ModuleKey[]): ModuleKey[] {
  const known = new Set(moduleRegistry.map((manifest) => manifest.key));
  const result: ModuleKey[] = [];
  const visiting = new Set<ModuleKey>();
  const visited = new Set<ModuleKey>();

  function visit(key: ModuleKey): void {
    if (!known.has(key)) throw new Error(`Unknown module: ${key}`);
    if (visiting.has(key)) throw new Error(`Module dependency cycle detected at: ${key}`);
    if (visited.has(key)) return;
    visiting.add(key);
    const manifest = getModule(key);
    if (!manifest) throw new Error(`Unknown module: ${key}`);
    manifest.dependencies.forEach(visit);
    visiting.delete(key);
    visited.add(key);
    result.push(key);
  }

  requested.forEach(visit);
  return result;
}

/** Detect malformed registry metadata early (duplicate keys/routes, bad references, cycles). */
export function validateModuleRegistry(): string[] {
  const errors: string[] = [];
  const keys = new Set<ModuleKey>();
  const routes = new Set<string>();
  for (const manifest of moduleRegistry) {
    if (keys.has(manifest.key)) errors.push(`Duplicate module key: ${manifest.key}`);
    keys.add(manifest.key);
    if (routes.has(manifest.route)) errors.push(`Duplicate module route: ${manifest.route}`);
    routes.add(manifest.route);
    if (manifest.dependencies.includes(manifest.key)) errors.push(`Self dependency: ${manifest.key}`);
    for (const dependency of manifest.dependencies) {
      if (!moduleRegistry.some((candidate) => candidate.key === dependency)) {
        errors.push(`Unknown dependency: ${manifest.key} -> ${dependency}`);
      }
    }
  }
  try {
    moduleRegistry.forEach((manifest) => resolveModuleDependencies([manifest.key]));
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Unknown dependency graph error");
  }
  return errors;
}

export function getModulesForBusinessType(type: BusinessType): readonly ModuleManifest[] {
  return moduleRegistry.filter((manifest) => manifest.businessTypes.includes(type));
}

/** Search a module collection by user-facing metadata or permission code. */
export function searchModules(
  query: string,
  modules: readonly ModuleManifest[] = moduleRegistry,
): ModuleManifest[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return [...modules];
  return modules.filter((manifest) =>
    [manifest.name, manifest.description, manifest.key, ...manifest.permissions]
      .some((value) => value.toLocaleLowerCase().includes(normalized)),
  );
}
