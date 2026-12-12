export type WorkOrderStatus = "REQUESTED" | "APPROVED" | "ASSIGNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
export interface MaintenanceWorkOrder {
  id: string; organizationId: string; propertyId: string; assetId: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT"; status: WorkOrderStatus;
  assignedStaffId?: string | null; requiredParts?: string[];
}
export function validateWorkOrder(order: MaintenanceWorkOrder): string[] {
  const errors: string[] = [];
  if (![order.id, order.organizationId, order.propertyId, order.assetId].every((v) => typeof v === "string" && v.trim())) errors.push("Work order, tenant, property and asset identifiers are required.");
  if (order.requiredParts?.some((part) => !part.trim())) errors.push("Required part identifiers cannot be blank.");
  if (order.requiredParts && new Set(order.requiredParts).size !== order.requiredParts.length) errors.push("Required parts must be unique.");
  return errors;
}
const transitions: Record<WorkOrderStatus, readonly WorkOrderStatus[]> = {
  REQUESTED: ["APPROVED", "CANCELLED"], APPROVED: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_PROGRESS", "ON_HOLD", "CANCELLED"], IN_PROGRESS: ["ON_HOLD", "COMPLETED"],
  ON_HOLD: ["ASSIGNED", "IN_PROGRESS", "CANCELLED"], COMPLETED: [], CANCELLED: [],
};
export function transitionWorkOrder(order: MaintenanceWorkOrder, next: WorkOrderStatus, actor: { organizationId: string; propertyId: string; staffId: string; role: "MANAGER" | "TECHNICIAN" }): MaintenanceWorkOrder {
  const errors = validateWorkOrder(order);
  if (errors.length) throw new Error(errors.join(" "));
  if (actor.organizationId !== order.organizationId || actor.propertyId !== order.propertyId) throw new Error("Actor must belong to the work order organization and property.");
  if (!transitions[order.status].includes(next)) throw new Error(`Work order cannot transition from ${order.status} to ${next}.`);
  if (next === "APPROVED" && actor.role !== "MANAGER") throw new Error("Only a manager may approve a work order.");
  if (next === "ASSIGNED" && actor.role !== "MANAGER") throw new Error("Only a manager may assign a work order.");
  if (next === "IN_PROGRESS" && (actor.role !== "TECHNICIAN" || order.assignedStaffId !== actor.staffId)) throw new Error("Only the assigned technician may start work.");
  if (next === "COMPLETED" && (actor.role !== "TECHNICIAN" || order.assignedStaffId !== actor.staffId)) throw new Error("Only the assigned technician may complete work.");
  if (next === "ON_HOLD" && actor.role !== "MANAGER" && order.assignedStaffId !== actor.staffId) throw new Error("Only the manager or assigned technician may place work on hold.");
  if (next === "CANCELLED" && actor.role !== "MANAGER") throw new Error("Only a manager may cancel a work order.");
  return { ...order, status: next };
}
export function assignWorkOrder(order: MaintenanceWorkOrder, staffId: string, actor: { organizationId: string; propertyId: string; role: "MANAGER" | "TECHNICIAN" }): MaintenanceWorkOrder {
  if (actor.role !== "MANAGER" || actor.organizationId !== order.organizationId || actor.propertyId !== order.propertyId) throw new Error("A property manager must assign work within the same organization and property.");
  if (order.status !== "APPROVED" && order.status !== "ON_HOLD") throw new Error("Only approved or on-hold work orders can be assigned.");
  if (!staffId.trim()) throw new Error("An assigned staff member is required.");
  return { ...order, assignedStaffId: staffId, status: "ASSIGNED" };
}
