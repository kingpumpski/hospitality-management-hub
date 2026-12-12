import type { ModuleKey } from "@/modules/registry";

export type WorkflowReadiness = "policy_ready" | "foundation" | "integration_pending";

export interface WorkspaceWorkflow {
  key: string;
  title: string;
  purpose: string;
  readiness: WorkflowReadiness;
  prerequisite?: string;
}

const workflows: Record<ModuleKey, readonly WorkspaceWorkflow[]> = {
  executive: [
    { key: "property-performance", title: "Property performance", purpose: "Consolidated occupancy, revenue, service and operating indicators.", readiness: "integration_pending", prerequisite: "Governed operational data and analytics pipeline" },
    { key: "exceptions", title: "Operational exceptions", purpose: "Review service, safety, finance and staffing exceptions.", readiness: "foundation", prerequisite: "Cross-module event and alert feeds" },
    { key: "decisions", title: "Management decisions", purpose: "Record accountable decisions and follow-up ownership.", readiness: "foundation", prerequisite: "Audited decision and task persistence" },
  ],
  "property-admin": [
    { key: "organization", title: "Organization and properties", purpose: "Manage tenant-owned properties and operating locations.", readiness: "integration_pending", prerequisite: "Tenant-scoped identity and persistence" },
    { key: "outlets", title: "Outlets and departments", purpose: "Configure restaurants, bars, kitchens and departments.", readiness: "foundation", prerequisite: "Property configuration service" },
    { key: "terminals", title: "Devices and terminals", purpose: "Register POS terminals, printers and operational devices.", readiness: "integration_pending", prerequisite: "Device registry and secure enrollment" },
  ],
  restaurant: [
    { key: "floor", title: "Floor and table plan", purpose: "Manage dining areas, tables, seating and table availability.", readiness: "foundation", prerequisite: "Property-scoped floor-plan persistence" },
    { key: "service", title: "Service sessions", purpose: "Open, manage and close table service sessions.", readiness: "policy_ready", prerequisite: "Authenticated POS and service-session API" },
    { key: "reservations", title: "Dining reservations", purpose: "Coordinate bookings, seating and table allocation.", readiness: "foundation", prerequisite: "Reservation persistence and conflict checks" },
  ],
  pos: [
    { key: "orders", title: "Order entry and amendments", purpose: "Create itemized orders with controlled discounts and tax calculations.", readiness: "policy_ready", prerequisite: "POS API, catalog and inventory transaction" },
    { key: "routing", title: "Service routing", purpose: "Route order items to kitchen, bar or other service stations.", readiness: "foundation", prerequisite: "Station routing and durable ticket outbox" },
    { key: "tenders", title: "Payments and receipts", purpose: "Authorize, capture, refund and reconcile customer payments.", readiness: "policy_ready", prerequisite: "Payment provider and finance posting adapters" },
  ],
  bar: [
    { key: "tabs", title: "Guest tabs", purpose: "Open and manage guest tabs, rounds and account settlement.", readiness: "foundation", prerequisite: "POS order and payment integration" },
    { key: "beverage-stock", title: "Beverage stock", purpose: "Track beverage inventory and measured stock usage.", readiness: "foundation", prerequisite: "Inventory movement and recipe integration" },
    { key: "service", title: "Bar service queue", purpose: "Coordinate preparation and service of drink orders.", readiness: "foundation", prerequisite: "Kitchen-ticket routing service" },
  ],
  pub: [
    { key: "combined-orders", title: "Food and beverage orders", purpose: "Coordinate combined orders across kitchen and bar.", readiness: "foundation", prerequisite: "POS and station-routing APIs" },
    { key: "tabs", title: "Tabs and settlement", purpose: "Manage guest tabs, split bills and settlement.", readiness: "foundation", prerequisite: "Payment provider integration" },
    { key: "stock", title: "Stock controls", purpose: "Monitor food and beverage consumption.", readiness: "foundation", prerequisite: "Inventory ledger integration" },
  ],
  club: [
    { key: "guest-list", title: "Guest list and entry", purpose: "Manage guest lists, admission decisions and attendance.", readiness: "foundation", prerequisite: "Guest identity and entry audit service" },
    { key: "vip", title: "VIP bookings", purpose: "Coordinate VIP tables, packages and service.", readiness: "foundation", prerequisite: "Reservation and POS integration" },
    { key: "membership", title: "Memberships", purpose: "Manage membership status and entitlements.", readiness: "integration_pending", prerequisite: "CRM and payment integration" },
  ],
  cafeteria: [
    { key: "queue", title: "Order queue", purpose: "Issue, sequence and fulfil meal orders.", readiness: "foundation", prerequisite: "POS queue and pickup persistence" },
    { key: "meal-plans", title: "Meal plans", purpose: "Validate eligible meal entitlements.", readiness: "foundation", prerequisite: "Customer entitlement service" },
    { key: "production", title: "Batch production", purpose: "Coordinate production quantities and pickup.", readiness: "foundation", prerequisite: "Recipe and inventory integration" },
  ],
  "hotel-pms": [
    { key: "availability", title: "Room availability", purpose: "Search room inventory against reservation windows.", readiness: "policy_ready", prerequisite: "Authenticated property API and database" },
    { key: "reservations", title: "Reservations and stays", purpose: "Manage reservation lifecycle and room conflicts.", readiness: "policy_ready", prerequisite: "Tenant-owned guest profiles and persistence" },
    { key: "folios", title: "Guest folios", purpose: "Validate charges, payments, credits and balances.", readiness: "policy_ready", prerequisite: "Atomic ledger posting and audit trail" },
  ],
  "front-desk": [
    { key: "arrivals", title: "Arrivals and check-in", purpose: "Review arrivals, verify readiness and assign rooms.", readiness: "foundation", prerequisite: "Reservation and identity APIs" },
    { key: "in-house", title: "In-house guests", purpose: "Manage stay changes, requests and guest communications.", readiness: "foundation", prerequisite: "Tenant-safe guest profile service" },
    { key: "departures", title: "Departures and check-out", purpose: "Review folio balances and complete guest departures.", readiness: "policy_ready", prerequisite: "Atomic folio settlement and reservation API" },
  ],
  housekeeping: [
    { key: "room-board", title: "Room status board", purpose: "Review room status, lanes and operational readiness.", readiness: "policy_ready", prerequisite: "Authenticated property API" },
    { key: "tasks", title: "Cleaning tasks", purpose: "Assign, execute and inspect room-cleaning work.", readiness: "policy_ready", prerequisite: "Task persistence and workforce identity" },
    { key: "inspections", title: "Inspections and rework", purpose: "Record independent inspections and return failed work.", readiness: "policy_ready", prerequisite: "Audit-backed task transition API" },
  ],
  laundry: [
    { key: "linen", title: "Linen register", purpose: "Track linen categories, par levels and losses.", readiness: "foundation", prerequisite: "Inventory item and location integration" },
    { key: "batches", title: "Laundry batches", purpose: "Track loads through wash, dry, finish and dispatch.", readiness: "foundation", prerequisite: "Batch and equipment persistence" },
    { key: "dispatch", title: "Department dispatch", purpose: "Record clean-linen returns to operating departments.", readiness: "foundation", prerequisite: "Inventory transfer ledger" },
  ],
  "room-service": [
    { key: "requests", title: "Guest requests", purpose: "Capture room-service requests and delivery instructions.", readiness: "foundation", prerequisite: "Authenticated guest and room context" },
    { key: "dispatch", title: "Preparation and dispatch", purpose: "Coordinate kitchen preparation and delivery.", readiness: "foundation", prerequisite: "POS and kitchen ticket integration" },
    { key: "posting", title: "Folio posting", purpose: "Post eligible room-service charges to the guest folio.", readiness: "policy_ready", prerequisite: "Atomic POS-to-folio posting" },
  ],
  kitchen: [
    { key: "tickets", title: "Kitchen tickets", purpose: "Manage preparation, progress, completion and dispatch.", readiness: "policy_ready", prerequisite: "Durable kitchen ticket API and station routing" },
    { key: "recipes", title: "Recipes and costing", purpose: "Maintain recipe yields and ingredient costs.", readiness: "policy_ready", prerequisite: "Recipe persistence and inventory valuation ledger" },
    { key: "production", title: "Production batches", purpose: "Plan batch quantities and record production output.", readiness: "foundation", prerequisite: "Production and stock transaction service" },
  ],
  inventory: [
    { key: "movements", title: "Stock movements", purpose: "Validate receipts, issues, adjustments and transfers.", readiness: "policy_ready", prerequisite: "Atomic inventory ledger and concurrency control" },
    { key: "valuation", title: "Stock valuation", purpose: "Calculate FIFO and weighted-average consumption costs.", readiness: "policy_ready", prerequisite: "Valuation ledger posting" },
    { key: "expiry", title: "Lots and expiry", purpose: "Monitor lot traceability and expiry exposure.", readiness: "foundation", prerequisite: "Lot-level stock persistence" },
  ],
  procurement: [
    { key: "orders", title: "Purchase orders", purpose: "Validate supplier orders and approval state.", readiness: "policy_ready", prerequisite: "Supplier and purchase-order persistence" },
    { key: "receipts", title: "Goods receipt", purpose: "Record cumulative receipt against ordered quantities.", readiness: "policy_ready", prerequisite: "Atomic receipt and stock ledger posting" },
    { key: "matching", title: "Invoice matching", purpose: "Match supplier invoices against orders and receipts.", readiness: "policy_ready", prerequisite: "Invoice persistence and AP integration" },
  ],
  finance: [
    { key: "journals", title: "General ledger journals", purpose: "Validate balanced, same-currency journal entries.", readiness: "policy_ready", prerequisite: "Ledger persistence and posting controls" },
    { key: "cash", title: "Cash reconciliation", purpose: "Reconcile expected and counted cash by currency.", readiness: "policy_ready", prerequisite: "Cash-up persistence and approval workflow" },
    { key: "settlement", title: "Payment settlement", purpose: "Reconcile payment provider settlements to finance.", readiness: "foundation", prerequisite: "Provider settlement feeds and bank integration" },
  ],
  workforce: [
    { key: "rosters", title: "Shift assignments", purpose: "Validate staffing, skills, leave and shift coverage.", readiness: "policy_ready", prerequisite: "Roster persistence and approved identity context" },
    { key: "attendance", title: "Attendance", purpose: "Record attendance, exceptions and supervisor review.", readiness: "foundation", prerequisite: "Time capture and attendance persistence" },
    { key: "leave", title: "Leave management", purpose: "Review leave requests and staffing impact.", readiness: "foundation", prerequisite: "Leave workflow and HR records" },
  ],
  crm: [
    { key: "profiles", title: "Guest profiles", purpose: "Maintain tenant-owned guest identity and preferences.", readiness: "foundation", prerequisite: "Tenant-owned guest profile migration" },
    { key: "consent", title: "Consent and privacy", purpose: "Record communication consent and lawful preferences.", readiness: "foundation", prerequisite: "Consent history and retention controls" },
    { key: "service", title: "Guest feedback", purpose: "Track complaints, feedback and service recovery.", readiness: "foundation", prerequisite: "Case management and notification services" },
  ],
  events: [
    { key: "enquiries", title: "Event enquiries and quotes", purpose: "Manage enquiries, quotations and event lifecycle.", readiness: "policy_ready", prerequisite: "Event persistence and quotation workflow" },
    { key: "venues", title: "Venue and resource scheduling", purpose: "Prevent overlapping confirmed venue bookings.", readiness: "policy_ready", prerequisite: "Transactional resource reservation API" },
    { key: "delivery", title: "Event delivery", purpose: "Coordinate staffing, catering and event completion.", readiness: "foundation", prerequisite: "Workforce, POS and inventory integration" },
  ],
  facilities: [
    { key: "assets", title: "Asset register", purpose: "Track property assets, condition and maintenance history.", readiness: "foundation", prerequisite: "Asset registry persistence" },
    { key: "workorders", title: "Maintenance work orders", purpose: "Approve, assign, hold and complete maintenance work.", readiness: "policy_ready", prerequisite: "Work-order API and inventory parts integration" },
    { key: "preventive", title: "Preventive maintenance", purpose: "Schedule recurring inspections and maintenance.", readiness: "foundation", prerequisite: "Recurring scheduler and work-order persistence" },
  ],
  "food-safety": [
    { key: "temperatures", title: "Temperature monitoring", purpose: "Validate readings against configured limits.", readiness: "policy_ready", prerequisite: "Device/manual capture and evidence persistence" },
    { key: "corrective", title: "Corrective actions", purpose: "Track corrective action ownership and independent verification.", readiness: "policy_ready", prerequisite: "Audited corrective-action service" },
    { key: "haccp", title: "HACCP and allergens", purpose: "Maintain controls, allergen records and traceability evidence.", readiness: "foundation", prerequisite: "Compliance register and document storage" },
  ],
  workflow: [
    { key: "approvals", title: "Maker-checker approvals", purpose: "Enforce eligible approvers, quorum and separation of duties.", readiness: "policy_ready", prerequisite: "Approval persistence and authenticated decisions" },
    { key: "definitions", title: "Workflow definitions", purpose: "Configure versioned workflow rules and escalation paths.", readiness: "foundation", prerequisite: "Workflow definition engine" },
    { key: "audit", title: "Decision audit", purpose: "Retain immutable approval and rejection history.", readiness: "foundation", prerequisite: "Audit event and outbox integration" },
  ],
  communications: [
    { key: "inbox", title: "Notification inbox", purpose: "Review user and property-scoped notifications.", readiness: "foundation", prerequisite: "Notification persistence and authorization" },
    { key: "delivery", title: "Delivery tracking", purpose: "Track email, SMS and in-app delivery outcomes.", readiness: "integration_pending", prerequisite: "Configured messaging providers" },
    { key: "messages", title: "Internal messaging", purpose: "Coordinate operational communication.", readiness: "foundation", prerequisite: "Secure messaging service" },
  ],
  documents: [
    { key: "register", title: "Document register", purpose: "Index controlled documents and metadata.", readiness: "foundation", prerequisite: "Tenant-scoped document storage" },
    { key: "review", title: "Review and approval", purpose: "Manage document review, versioning and approval.", readiness: "foundation", prerequisite: "Document workflow and audit service" },
    { key: "retention", title: "Retention and exports", purpose: "Apply retention schedules and governed exports.", readiness: "foundation", prerequisite: "Retention policy engine and storage lifecycle" },
  ],
  analytics: [
    { key: "reports", title: "Operational reports", purpose: "Build governed reports from authorized module data.", readiness: "foundation", prerequisite: "Tenant-safe reporting views" },
    { key: "kpis", title: "Performance indicators", purpose: "Monitor occupancy, revenue, labour and service measures.", readiness: "foundation", prerequisite: "Validated metric definitions and data pipeline" },
    { key: "delivery", title: "Scheduled delivery", purpose: "Distribute approved reports to authorized recipients.", readiness: "integration_pending", prerequisite: "Scheduler and messaging providers" },
  ],
  "ai-assistant": [
    { key: "insights", title: "Evidence-backed insights", purpose: "Explain operational patterns using authorized source data.", readiness: "foundation", prerequisite: "Governed analytics and permission filtering" },
    { key: "forecasts", title: "Forecasts", purpose: "Estimate demand and resource requirements.", readiness: "foundation", prerequisite: "Validated historical data and forecast evaluation" },
    { key: "recommendations", title: "Recommendations", purpose: "Present reviewable recommendations with source evidence.", readiness: "foundation", prerequisite: "Decision audit and human approval controls" },
  ],
  integrations: [
    { key: "providers", title: "Provider connections", purpose: "Configure payment, messaging and external service adapters.", readiness: "integration_pending", prerequisite: "Approved provider credentials and callback URLs" },
    { key: "webhooks", title: "Webhook delivery", purpose: "Manage signed events, retries and delivery history.", readiness: "foundation", prerequisite: "Durable outbox and webhook worker" },
    { key: "devices", title: "Devices and terminals", purpose: "Monitor printer, terminal and device connectivity.", readiness: "foundation", prerequisite: "Device enrollment and health telemetry" },
  ],
  "saas-admin": [
    { key: "tenants", title: "Tenant administration", purpose: "Manage tenant lifecycle and platform-level controls.", readiness: "foundation", prerequisite: "Platform identity and tenant isolation" },
    { key: "plans", title: "Plans and entitlements", purpose: "Configure subscription plans and module entitlements.", readiness: "foundation", prerequisite: "Billing and entitlement services" },
    { key: "metering", title: "Usage metering", purpose: "Measure and govern platform usage.", readiness: "foundation", prerequisite: "Usage event pipeline and billing integration" },
  ],
  sustainability: [
    { key: "waste", title: "Food waste", purpose: "Record waste categories and reduction measures.", readiness: "foundation", prerequisite: "Kitchen and inventory data capture" },
    { key: "utilities", title: "Energy and water", purpose: "Monitor resource consumption by property.", readiness: "foundation", prerequisite: "Meter readings and utility data integration" },
    { key: "reporting", title: "Sustainability reporting", purpose: "Prepare auditable resource-efficiency indicators.", readiness: "foundation", prerequisite: "Governed analytics data model" },
  ],
};

export function getWorkspaceWorkflows(module: ModuleKey): readonly WorkspaceWorkflow[] {
  return workflows[module];
}

export function getWorkflowReadinessSummary(module: ModuleKey) {
  const items = workflows[module];
  return {
    total: items.length,
    policyReady: items.filter((item) => item.readiness === "policy_ready").length,
    foundation: items.filter((item) => item.readiness === "foundation").length,
    integrationPending: items.filter((item) => item.readiness === "integration_pending").length,
  };
}
