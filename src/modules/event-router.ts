import { validateModuleDependencies, type ModuleKey } from "./registry";
import { getDomainEventContract, validateDomainEventEnvelope, type DomainEventEnvelope } from "./integration-contracts";

export type EventDispatchPlan =
  | {
      valid: true;
      eventType: string;
      correlationId: string;
      deliveries: Array<{
        consumer: ModuleKey;
        organizationId: string;
        propertyId?: string;
        eventId: string;
        correlationId: string;
        dedupeKey: string;
        causationId: string;
        payload: Record<string, unknown>;
      }>;
    }
  | {
      valid: false;
      reason: "invalid_envelope" | "unknown_event_type" | "publisher_not_authorized" | "owner_module_disabled" | "invalid_module_activation";
      details?: readonly string[];
    };

/**
 * Build an idempotent dispatch plan only. publisherPermissions must come from
 * a server-verified context, never client input. Persist deliveries through the
 * outbox and require each consumer to re-authorize referenced records.
 */
export function resolveEventDispatchPlan(
  envelope: DomainEventEnvelope,
  enabledModules: readonly ModuleKey[],
  publisherPermissions: readonly string[],
): EventDispatchPlan {
  const validation = validateDomainEventEnvelope(envelope);
  if (validation.length) {
    return {
      valid: false,
      reason: validation.includes("unknown_event_type") ? "unknown_event_type" : "invalid_envelope",
      details: validation,
    };
  }
  const contract = getDomainEventContract(envelope.type);
  if (!contract) return { valid: false, reason: "unknown_event_type" };
  if (!publisherPermissions.includes(contract.requiredPermission)) {
    return { valid: false, reason: "publisher_not_authorized" };
  }
  const enabled = new Set(enabledModules);
  if (!enabled.has(contract.owner)) return { valid: false, reason: "owner_module_disabled" };
  const dependencyCheck = validateModuleDependencies(enabledModules);
  if (!dependencyCheck.valid) {
    return { valid: false, reason: "invalid_module_activation", details: [
      ...dependencyCheck.unknown.map((key) => `unknown_module:${key}`),
      ...dependencyCheck.missing.map((item) => `missing_dependency:${item.module}:${item.dependency}`),
      ...dependencyCheck.duplicates.map((key) => `duplicate_module:${key}`),
    ] };
  }
  return {
    valid: true,
    eventType: contract.type,
    correlationId: envelope.correlationId,
    deliveries: contract.consumers
      .filter((consumer) => enabled.has(consumer))
      .map((consumer) => ({
        consumer,
        organizationId: envelope.organizationId,
        ...(envelope.propertyId ? { propertyId: envelope.propertyId } : {}),
        eventId: envelope.eventId,
        correlationId: envelope.correlationId,
        dedupeKey: `${envelope.idempotencyKey}:${consumer}`,
        causationId: envelope.eventId,
        payload: envelope.payload,
      })),
  };
}
