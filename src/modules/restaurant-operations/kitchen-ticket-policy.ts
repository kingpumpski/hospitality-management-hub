export type KitchenTicketStatus = "NEW" | "ACCEPTED" | "IN_PROGRESS" | "READY" | "SERVED" | "CANCELLED";
export type KitchenTicketLine = Readonly<{
  orderLineId: string; itemId: string; description: string; quantityMilli: number;
}>;
export type KitchenTicket = Readonly<{
  id: string; orderId: string; propertyId: string; outletId: string; stationId: string;
  status: KitchenTicketStatus; createdAt: string; lines: readonly KitchenTicketLine[];
}>;

const transitions: Readonly<Record<KitchenTicketStatus, readonly KitchenTicketStatus[]>> = {
  NEW: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["IN_PROGRESS"],
  IN_PROGRESS: ["READY"],
  READY: ["SERVED"],
  SERVED: [],
  CANCELLED: [],
};

export function canTransitionKitchenTicket(from: KitchenTicketStatus, to: KitchenTicketStatus): boolean {
  return transitions[from].includes(to);
}
export function getAllowedKitchenTicketTransitions(status: KitchenTicketStatus): readonly KitchenTicketStatus[] {
  return transitions[status];
}

export function validateKitchenTicket(ticket: KitchenTicket): string[] {
  const errors: string[] = [];
  if (![ticket.id, ticket.orderId, ticket.propertyId, ticket.outletId, ticket.stationId].every((value) => value.trim())) {
    errors.push("Ticket, order, property, outlet and kitchen station identifiers are required.");
  }
  if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(ticket.createdAt) || !Number.isFinite(Date.parse(ticket.createdAt))) {
    errors.push("Ticket creation time must be a valid ISO timestamp with an explicit timezone.");
  }
  if (ticket.lines.length === 0) errors.push("A kitchen ticket must contain at least one order line.");
  const ids = new Set<string>();
  for (const [index, line] of ticket.lines.entries()) {
    if (!line.orderLineId.trim() || !line.itemId.trim() || !line.description.trim()) errors.push(`Ticket line ${index + 1}: order line, item and description are required.`);
    if (ids.has(line.orderLineId)) errors.push(`Ticket line ${index + 1}: duplicate order line.`);
    ids.add(line.orderLineId);
    if (!Number.isSafeInteger(line.quantityMilli) || line.quantityMilli <= 0) errors.push(`Ticket line ${index + 1}: quantity must be a positive integer in thousandths.`);
  }
  return errors;
}

export function transitionKitchenTicket(ticket: KitchenTicket, next: KitchenTicketStatus): KitchenTicket {
  const errors = validateKitchenTicket(ticket);
  if (errors.length) throw new Error(errors.join(" "));
  if (!canTransitionKitchenTicket(ticket.status, next)) throw new Error("Kitchen ticket transition is not permitted.");
  return Object.freeze({ ...ticket, status: next });
}

/** A dispatched ticket cannot be cancelled through the ordinary lifecycle; use a separately authorized exception workflow. */
export function requiresKitchenCancellationException(status: KitchenTicketStatus): boolean {
  return status === "ACCEPTED" || status === "IN_PROGRESS" || status === "READY";
}
