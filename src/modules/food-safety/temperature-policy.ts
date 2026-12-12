export interface TemperatureObservation {
  id: string; organizationId: string; propertyId: string; recordedAt: string;
  measuredValue: number; unit: "C" | "F"; lowerLimit?: number; upperLimit?: number;
}
export interface TemperatureAssessment { compliant: boolean; errors: string[]; deviation: "LOW" | "HIGH" | null; }
const instant = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
export function assessTemperature(observation: TemperatureObservation): TemperatureAssessment {
  const errors: string[] = [];
  if (![observation.id, observation.organizationId, observation.propertyId].every((v) => v.trim())) errors.push("Observation and tenant identifiers are required.");
  if (!instant.test(observation.recordedAt) || !Number.isFinite(Date.parse(observation.recordedAt))) errors.push("Recorded time must be a valid explicit-timezone ISO timestamp.");
  if (!Number.isFinite(observation.measuredValue)) errors.push("Measured temperature must be a finite number.");
  if (observation.lowerLimit !== undefined && !Number.isFinite(observation.lowerLimit)) errors.push("Lower limit must be finite.");
  if (observation.upperLimit !== undefined && !Number.isFinite(observation.upperLimit)) errors.push("Upper limit must be finite.");
  if (observation.lowerLimit !== undefined && observation.upperLimit !== undefined && observation.lowerLimit > observation.upperLimit) errors.push("Lower limit cannot exceed upper limit.");
  const deviation = observation.lowerLimit !== undefined && observation.measuredValue < observation.lowerLimit ? "LOW"
    : observation.upperLimit !== undefined && observation.measuredValue > observation.upperLimit ? "HIGH" : null;
  return { compliant: errors.length === 0 && deviation === null, errors, deviation };
}
export interface CorrectiveAction {
  id: string; organizationId: string; propertyId: string; observationId: string;
  description: string; ownerId: string; status: "OPEN" | "IN_PROGRESS" | "VERIFIED" | "CLOSED";
}
const correctiveTransitions: Record<CorrectiveAction["status"], readonly CorrectiveAction["status"][]> = {
  OPEN: ["IN_PROGRESS"], IN_PROGRESS: ["VERIFIED"], VERIFIED: ["CLOSED"], CLOSED: [],
};
export function transitionCorrectiveAction(action: CorrectiveAction, next: CorrectiveAction["status"], actor: { organizationId: string; propertyId: string; userId: string; canVerify: boolean }): CorrectiveAction {
  if (actor.organizationId !== action.organizationId || actor.propertyId !== action.propertyId) throw new Error("Actor must belong to the corrective action organization and property.");
  if (!action.description.trim() || !action.ownerId.trim() || !action.observationId.trim()) throw new Error("Corrective action description, owner and observation are required.");
  if (!correctiveTransitions[action.status].includes(next)) throw new Error(`Corrective action cannot transition from ${action.status} to ${next}.`);
  if (next === "VERIFIED" && (!actor.canVerify || actor.userId === action.ownerId)) throw new Error("Verification requires an authorized reviewer independent of the action owner.");
  return { ...action, status: next };
}
