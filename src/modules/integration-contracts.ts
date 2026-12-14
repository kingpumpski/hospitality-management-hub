import { moduleRegistry, type ModuleKey } from "./registry";
import { permissionCatalog } from "../security/permission-catalog";

export type EventClassification = "internal" | "financial" | "guest-sensitive" | "security";

export interface DomainEventContract {
  type: string;
  version: 1;
  owner: ModuleKey;
  consumers: readonly ModuleKey[];
  requiredPermission: string;
  classification: EventClassification;
  payloadFields: readonly string[];
  description: string;
}

export interface DomainEventEnvelope<TPayload extends Record<string, unknown> = Record<string, unknown>> {
  eventId: string;
  type: string;
  schemaVersion: 1;
  organizationId: string;
  propertyId?: string;
  actorIdentityId?: string;
  correlationId: string;
  causationId?: string;
  idempotencyKey: string;
  occurredAt: string;
  payload: TPayload;
}

export const domainEventContracts: readonly DomainEventContract[] = [
  { type: "property.created", version: 1, owner: "property-admin", consumers: ["executive", "analytics", "integrations"], requiredPermission: "property.create", classification: "internal", payloadFields: ["propertyId", "propertyType"], description: "A tenant-owned property was created." },
  { type: "restaurant.service.opened", version: 1, owner: "restaurant", consumers: ["pos", "kitchen", "analytics"], requiredPermission: "restaurant.service.manage", classification: "internal", payloadFields: ["serviceSessionId", "tableId"], description: "A restaurant service session opened." },
  { type: "pos.order.placed", version: 1, owner: "pos", consumers: ["kitchen", "inventory", "finance", "communications", "analytics"], requiredPermission: "pos.order.create", classification: "financial", payloadFields: ["orderId", "orderType", "currency"], description: "An order was accepted and routed for fulfilment." },
  { type: "bar.tab.closed", version: 1, owner: "bar", consumers: ["pos", "inventory", "finance", "analytics"], requiredPermission: "bar.tabs.manage", classification: "financial", payloadFields: ["tabId", "orderId"], description: "A bar tab was closed and is ready for settlement." },
  { type: "pub.service.completed", version: 1, owner: "pub", consumers: ["finance", "inventory", "analytics"], requiredPermission: "pub.service.manage", classification: "financial", payloadFields: ["serviceId", "orderId"], description: "A combined pub service was completed." },
  { type: "club.entry.recorded", version: 1, owner: "club", consumers: ["crm", "events", "analytics"], requiredPermission: "club.entry.manage", classification: "guest-sensitive", payloadFields: ["entryId", "eventId"], description: "A guest admission decision was recorded without exposing guest contact details." },
  { type: "cafeteria.order.fulfilled", version: 1, owner: "cafeteria", consumers: ["inventory", "finance", "analytics"], requiredPermission: "cafeteria.queue.manage", classification: "financial", payloadFields: ["ticketId", "mealPlanId"], description: "A cafeteria order was fulfilled." },
  { type: "reservation.confirmed", version: 1, owner: "hotel-pms", consumers: ["front-desk", "housekeeping", "crm", "communications", "analytics"], requiredPermission: "hotel.reservation.create", classification: "guest-sensitive", payloadFields: ["reservationId", "roomId", "arrivalDate", "departureDate"], description: "A reservation was confirmed; guest PII is intentionally excluded." },
  { type: "stay.checked_in", version: 1, owner: "front-desk", consumers: ["housekeeping", "room-service", "finance", "communications", "analytics"], requiredPermission: "frontdesk.checkin.execute", classification: "guest-sensitive", payloadFields: ["reservationId", "roomId"], description: "A guest stay began." },
  { type: "stay.checked_out", version: 1, owner: "front-desk", consumers: ["housekeeping", "finance", "crm", "communications", "analytics"], requiredPermission: "frontdesk.checkout.execute", classification: "guest-sensitive", payloadFields: ["reservationId", "roomId"], description: "A guest stay ended and room turnover can begin." },
  { type: "housekeeping.room_status.changed", version: 1, owner: "housekeeping", consumers: ["hotel-pms", "front-desk", "executive", "analytics"], requiredPermission: "housekeeping.tasks.execute", classification: "internal", payloadFields: ["roomId", "previousStatus", "status"], description: "Room readiness changed." },
  { type: "housekeeping.task.completed", version: 1, owner: "housekeeping", consumers: ["front-desk", "facilities", "communications"], requiredPermission: "housekeeping.tasks.execute", classification: "internal", payloadFields: ["taskId", "roomId"], description: "A housekeeping task was completed and may require inspection." },
  { type: "laundry.batch.completed", version: 1, owner: "laundry", consumers: ["inventory", "housekeeping", "analytics"], requiredPermission: "laundry.batch.update", classification: "internal", payloadFields: ["batchId", "linenItemId", "quantity"], description: "A laundry batch completed processing." },
  { type: "roomservice.delivery.completed", version: 1, owner: "room-service", consumers: ["hotel-pms", "finance", "communications"], requiredPermission: "roomservice.deliver", classification: "financial", payloadFields: ["orderId", "reservationId"], description: "A room-service order was delivered and may be posted to a folio." },
  { type: "kitchen.ticket.completed", version: 1, owner: "kitchen", consumers: ["pos", "restaurant", "room-service", "cafeteria", "analytics"], requiredPermission: "kitchen.ticket.complete", classification: "internal", payloadFields: ["ticketId", "orderId", "stationId"], description: "A kitchen ticket was completed." },
  { type: "inventory.stock.low", version: 1, owner: "inventory", consumers: ["procurement", "kitchen", "executive", "analytics"], requiredPermission: "inventory.stock.view", classification: "internal", payloadFields: ["itemId", "locationId", "availableQuantity"], description: "Available stock crossed its configured reorder threshold." },
  { type: "procurement.purchase_order.approved", version: 1, owner: "procurement", consumers: ["finance", "inventory", "communications"], requiredPermission: "procurement.purchaseorder.approve", classification: "financial", payloadFields: ["purchaseOrderId", "supplierId", "currency"], description: "A purchase order passed its approval controls." },
  { type: "procurement.goods_receipt.accepted", version: 1, owner: "procurement", consumers: ["inventory", "finance", "documents"], requiredPermission: "procurement.receipt.create", classification: "financial", payloadFields: ["goodsReceiptId", "purchaseOrderId"], description: "Goods were received and accepted." },
  { type: "finance.payment.posted", version: 1, owner: "finance", consumers: ["pos", "procurement", "events", "analytics", "communications"], requiredPermission: "finance.payment.receive", classification: "financial", payloadFields: ["paymentId", "sourceType", "currency"], description: "A financial payment was posted to the ledger." },
  { type: "finance.period.closed", version: 1, owner: "finance", consumers: ["executive", "analytics", "documents"], requiredPermission: "finance.period.close", classification: "financial", payloadFields: ["periodId", "closedAt"], description: "A finance period was closed." },
  { type: "workforce.shift.published", version: 1, owner: "workforce", consumers: ["housekeeping", "restaurant", "kitchen", "front-desk", "communications"], requiredPermission: "workforce.shift.manage", classification: "internal", payloadFields: ["shiftId", "departmentId", "startsAt", "endsAt"], description: "A roster was published to assigned staff." },
  { type: "crm.guest_consent.updated", version: 1, owner: "crm", consumers: ["communications", "ai-assistant", "analytics"], requiredPermission: "crm.consent.manage", classification: "guest-sensitive", payloadFields: ["guestId", "consentCategory", "consentStatus"], description: "A guest consent preference changed; downstream channels must respect it." },
  { type: "events.booking.confirmed", version: 1, owner: "events", consumers: ["inventory", "workforce", "pos", "finance", "communications"], requiredPermission: "events.booking.manage", classification: "financial", payloadFields: ["eventBookingId", "venueId", "startsAt", "endsAt"], description: "An event booking was confirmed." },
  { type: "facilities.workorder.created", version: 1, owner: "facilities", consumers: ["inventory", "workforce", "communications", "executive"], requiredPermission: "facilities.workorder.create", classification: "internal", payloadFields: ["workOrderId", "assetId", "priority"], description: "A maintenance work order was created." },
  { type: "compliance.corrective_action.opened", version: 1, owner: "food-safety", consumers: ["kitchen", "facilities", "workflow", "communications"], requiredPermission: "compliance.corrective.create", classification: "internal", payloadFields: ["actionId", "controlId", "severity"], description: "A food-safety corrective action requires accountable follow-up." },
  { type: "workflow.approval.requested", version: 1, owner: "workflow", consumers: ["communications", "documents", "analytics"], requiredPermission: "workflow.approval.submit", classification: "internal", payloadFields: ["approvalId", "entityType", "entityId"], description: "A maker-checker approval is awaiting an eligible independent approver." },
  { type: "workflow.execution.started", version: 1, owner: "workflow", consumers: moduleRegistry.filter((manifest) => manifest.key !== "workflow").map((manifest) => manifest.key), requiredPermission: "workflow.definition.manage", classification: "internal", payloadFields: ["workflowInstanceId", "workflowDefinitionId", "moduleKey"], description: "A governed workflow instance started in a module." },
  { type: "workflow.execution.completed", version: 1, owner: "workflow", consumers: moduleRegistry.filter((manifest) => manifest.key !== "workflow").map((manifest) => manifest.key), requiredPermission: "workflow.definition.manage", classification: "internal", payloadFields: ["workflowInstanceId", "workflowDefinitionId", "moduleKey", "status"], description: "A governed workflow instance reached a successful terminal state." },
  { type: "communications.delivery.failed", version: 1, owner: "communications", consumers: ["integrations", "executive", "analytics"], requiredPermission: "communications.delivery.view", classification: "internal", payloadFields: ["deliveryId", "channel", "failureCode"], description: "A message delivery failed and may require retry or provider intervention." },
  { type: "documents.document.approved", version: 1, owner: "documents", consumers: ["workflow", "communications", "analytics"], requiredPermission: "documents.approve", classification: "internal", payloadFields: ["documentId", "versionId", "approvalId"], description: "A controlled document version was approved." },
  { type: "analytics.report.ready", version: 1, owner: "analytics", consumers: ["executive", "communications", "documents"], requiredPermission: "analytics.report.create", classification: "internal", payloadFields: ["reportId", "reportVersion", "generatedAt"], description: "A governed report is ready for authorized recipients." },
  { type: "ai.recommendation.created", version: 1, owner: "ai-assistant", consumers: ["executive", "workflow", "analytics"], requiredPermission: "ai.recommendation.review", classification: "internal", payloadFields: ["recommendationId", "sourceReportId", "confidenceBand"], description: "An evidence-backed recommendation is ready for human review." },
  { type: "integrations.connection.failed", version: 1, owner: "integrations", consumers: ["communications", "executive", "analytics"], requiredPermission: "integrations.view", classification: "security", payloadFields: ["connectionId", "providerKey", "failureCode"], description: "An integration connection failed health checks." },
  { type: "platform.module.activated", version: 1, owner: "saas-admin", consumers: ["property-admin", "integrations", "analytics"], requiredPermission: "platform.entitlement.manage", classification: "security", payloadFields: ["organizationId", "moduleKey", "entitlementVersion"], description: "A module entitlement was activated for an organization." },
  { type: "sustainability.metric.recorded", version: 1, owner: "sustainability", consumers: ["analytics", "executive", "food-safety"], requiredPermission: "sustainability.utility.record", classification: "internal", payloadFields: ["metricId", "metricType", "period"], description: "A sustainability resource metric was recorded." },
];

const eventByType = new Map(domainEventContracts.map((contract) => [contract.type, contract]));

export function getDomainEventContract(type: string): DomainEventContract | undefined {
  return eventByType.get(type);
}

export function getEventsOwnedBy(module: ModuleKey): readonly DomainEventContract[] {
  return domainEventContracts.filter((contract) => contract.owner === module);
}

export function getEventsConsumedBy(module: ModuleKey): readonly DomainEventContract[] {
  return domainEventContracts.filter((contract) => contract.consumers.includes(module));
}

export function validateDomainEventContracts(): string[] {
  const errors: string[] = [];
  const types = new Set<string>();
  const modules = new Set(moduleRegistry.map((manifest) => manifest.key));
  for (const contract of domainEventContracts) {
    if (types.has(contract.type)) errors.push(`Duplicate event contract: ${contract.type}`);
    types.add(contract.type);
    if (!modules.has(contract.owner)) errors.push(`Unknown event owner: ${contract.type} -> ${contract.owner}`);
    for (const consumer of contract.consumers) {
      if (!modules.has(consumer)) errors.push(`Unknown event consumer: ${contract.type} -> ${consumer}`);
      if (consumer === contract.owner) errors.push(`Event owner cannot subscribe to its own event: ${contract.type}`);
    }
    if (!permissionCatalog.some((permission) => permission.code === contract.requiredPermission)) {
      errors.push(`Unknown event permission: ${contract.type} -> ${contract.requiredPermission}`);
    }
    if (contract.payloadFields.some((field) => /email|phone|password|token|cardnumber|guestname/i.test(field))) {
      errors.push(`Potential personal or credential data in event contract: ${contract.type}`);
    }
  }
  for (const manifest of moduleRegistry) {
    if (!domainEventContracts.some((contract) => contract.owner === manifest.key || contract.consumers.includes(manifest.key))) {
      errors.push(`Module has no communication contract: ${manifest.key}`);
    }
  }
  return errors;
}

/** Validate untrusted input before it is persisted to the transactional outbox. */
export function validateDomainEventEnvelope(input: unknown): string[] {
  const errors: string[] = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) return ["invalid_envelope"];
  const envelope = input as Partial<DomainEventEnvelope>;
  const requiredStrings = ["eventId", "type", "organizationId", "correlationId", "idempotencyKey"] as const;
  for (const field of requiredStrings) {
    const value = envelope[field];
    if (typeof value !== "string" || value.trim().length === 0) errors.push(`missing_or_invalid_${field}`);
  }
  const contract = typeof envelope.type === "string" ? getDomainEventContract(envelope.type) : undefined;
  if (typeof envelope.type === "string" && !contract) errors.push("unknown_event_type");
  if (envelope.schemaVersion !== 1 || contract?.version !== envelope.schemaVersion) errors.push("unsupported_schema_version");
  if (typeof envelope.occurredAt !== "string" ||
      !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:\\d{2})$/.test(envelope.occurredAt) ||
      !Number.isFinite(Date.parse(envelope.occurredAt))) {
    errors.push("invalid_occurred_at");
  }
  if (envelope.propertyId !== undefined && (typeof envelope.propertyId !== "string" || !envelope.propertyId.trim())) {
    errors.push("invalid_property_id");
  }
  if (envelope.actorIdentityId !== undefined && (typeof envelope.actorIdentityId !== "string" || !envelope.actorIdentityId.trim())) {
    errors.push("invalid_actor_identity_id");
  }
  if (envelope.causationId !== undefined && (typeof envelope.causationId !== "string" || !envelope.causationId.trim())) {
    errors.push("invalid_causation_id");
  }
  if (!envelope.payload || typeof envelope.payload !== "object" || Array.isArray(envelope.payload)) {
    errors.push("invalid_payload");
  } else if (contract) {
    const allowed = new Set(contract.payloadFields);
    for (const key of Object.keys(envelope.payload)) {
      if (!allowed.has(key)) errors.push(`unexpected_payload_field:${key}`);
    }
  }
  return errors;
}
