export type DispatchOrderLine = Readonly<{
  id: string;
  itemId: string;
  quantityMilli: number;
}>;

export type DispatchOrder = Readonly<{
  id: string;
  organizationId: string;
  propertyId: string;
  outletId: string;
  lines: readonly DispatchOrderLine[];
}>;

export type KitchenStationRoute = Readonly<{
  itemId: string;
  stationId: string;
}>;

export type DispatchTicketPlan = Readonly<{
  idempotencyKey: string;
  orderId: string;
  organizationId: string;
  propertyId: string;
  outletId: string;
  stationId: string;
  lines: readonly DispatchOrderLine[];
}>;

const required = (value: string) => typeof value === "string" && value.trim().length > 0;

/**
 * Builds a deterministic, station-partitioned dispatch plan.
 * Persistence must insert each ticket and its outbox event in one transaction,
 * using idempotencyKey as a unique tenant-scoped key.
 */
export function buildKitchenDispatchPlan(
  order: DispatchOrder,
  routes: readonly KitchenStationRoute[],
): readonly DispatchTicketPlan[] {
  const errors: string[] = [];
  if (![order.id, order.organizationId, order.propertyId, order.outletId].every(required)) {
    errors.push("Order, organization, property and outlet identifiers are required.");
  }
  if (order.lines.length === 0) errors.push("An order must contain at least one line.");

  const lineIds = new Set<string>();
  for (const [index, line] of order.lines.entries()) {
    if (!required(line.id) || !required(line.itemId)) errors.push(`Order line ${index + 1}: line and item identifiers are required.`);
    if (lineIds.has(line.id)) errors.push(`Order line ${index + 1}: duplicate line identifier.`);
    lineIds.add(line.id);
    if (!Number.isSafeInteger(line.quantityMilli) || line.quantityMilli <= 0) {
      errors.push(`Order line ${index + 1}: quantity must be a positive safe integer in thousandths.`);
    }
  }

  const routeByItem = new Map<string, string>();
  for (const [index, route] of routes.entries()) {
    if (!required(route.itemId) || !required(route.stationId)) {
      errors.push(`Route ${index + 1}: item and station identifiers are required.`);
      continue;
    }
    if (routeByItem.has(route.itemId)) errors.push(`Item ${route.itemId} has more than one kitchen station route.`);
    routeByItem.set(route.itemId, route.stationId);
  }

  const orderItemIds = new Set(order.lines.map((line) => line.itemId));
  for (const itemId of orderItemIds) {
    if (!routeByItem.has(itemId)) errors.push(`Item ${itemId} has no kitchen station route.`);
  }
  for (const itemId of routeByItem.keys()) {
    if (!orderItemIds.has(itemId)) errors.push(`Route references item ${itemId} that is not present on this order.`);
  }
  if (errors.length) throw new Error(errors.join(" "));

  const grouped = new Map<string, DispatchOrderLine[]>();
  for (const line of order.lines) {
    const stationId = routeByItem.get(line.itemId)!;
    const stationLines = grouped.get(stationId) ?? [];
    stationLines.push(Object.freeze({ ...line }));
    grouped.set(stationId, stationLines);
  }

  return Object.freeze(
    [...grouped.entries()]
      .sort(([stationA], [stationB]) => stationA.localeCompare(stationB))
      .map(([stationId, lines]) => Object.freeze({
        idempotencyKey: `kitchen-dispatch:${order.organizationId}:${order.id}:${stationId}`,
        orderId: order.id,
        organizationId: order.organizationId,
        propertyId: order.propertyId,
        outletId: order.outletId,
        stationId,
        lines: Object.freeze(lines),
      })),
  );
}

export type DispatchProgress =
  | "NOT_DISPATCHED"
  | "IN_PREPARATION"
  | "PARTIALLY_FULFILLED"
  | "FULFILLED"
  | "CANCELLED";

export type DispatchTicketProgress = "NEW" | "ACCEPTED" | "IN_PROGRESS" | "READY" | "SERVED" | "CANCELLED";

/** Derives the customer-facing order progress from all station tickets, never from one station alone. */
export function deriveDispatchProgress(
  tickets: readonly Readonly<{ status: DispatchTicketProgress }>[],
): DispatchProgress {
  if (tickets.length === 0) return "NOT_DISPATCHED";
  if (tickets.every((ticket) => ticket.status === "CANCELLED")) return "CANCELLED";
  if (tickets.every((ticket) => ticket.status === "SERVED" || ticket.status === "CANCELLED")) {
    return tickets.some((ticket) => ticket.status === "SERVED") ? "PARTIALLY_FULFILLED" : "CANCELLED";
  }
  if (tickets.every((ticket) => ticket.status === "SERVED")) return "FULFILLED";
  if (tickets.some((ticket) => ticket.status === "SERVED" || ticket.status === "READY")) return "PARTIALLY_FULFILLED";
  return "IN_PREPARATION";
}
