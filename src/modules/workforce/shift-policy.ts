export type WorkforceShift = Readonly<{
  id: string; organizationId: string; propertyId: string; startAt: string; endAt: string;
  requiredSkillCodes: readonly string[];
}>;
export type WorkforceStaff = Readonly<{
  id: string; organizationId: string; propertyId: string; employmentStatus: "ACTIVE" | "INACTIVE";
  skillCodes: readonly string[];
}>;
export type ShiftAssignment = Readonly<{
  id: string; shiftId: string; staffId: string; propertyId: string; startAt: string; endAt: string;
}>;
export type LeavePeriod = Readonly<{
  id: string; staffId: string; propertyId: string; startAt: string; endAt: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
}>;
export type ShiftAssignmentPolicy = Readonly<{
  minimumRestMinutes: number;
  maximumMinutesInSevenDays?: number;
}>;
export type AssignmentAssessment = Readonly<{
  errors: readonly string[];
  warnings: readonly string[];
  assignable: boolean;
}>;

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
function validInstant(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
}
function validInterval(startAt: string, endAt: string): boolean {
  return validInstant(startAt) && validInstant(endAt) && Date.parse(startAt) < Date.parse(endAt);
}
function overlaps(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && endA > startB;
}
function intersectionMinutes(startA: number, endA: number, startB: number, endB: number): number {
  return Math.max(0, Math.min(endA, endB) - Math.max(startA, startB)) / 60_000;
}

export function validateWorkforceShift(shift: WorkforceShift): string[] {
  const errors: string[] = [];
  if (![shift.id, shift.organizationId, shift.propertyId].every((value) => value.trim())) errors.push("Shift, organization and property identifiers are required.");
  if (!validInterval(shift.startAt, shift.endAt)) errors.push("Shift start and end must be valid ISO timestamps with explicit timezones, and end must follow start.");
  if (new Set(shift.requiredSkillCodes).size !== shift.requiredSkillCodes.length || shift.requiredSkillCodes.some((code) => !code.trim())) {
    errors.push("Required shift skills must be non-empty and unique.");
  }
  return errors;
}

export function assessShiftAssignment(input: {
  assignmentId: string;
  shift: WorkforceShift;
  staff: WorkforceStaff;
  existingAssignments: readonly ShiftAssignment[];
  leavePeriods: readonly LeavePeriod[];
  policy: ShiftAssignmentPolicy;
}): AssignmentAssessment {
  const errors = [...validateWorkforceShift(input.shift)];
  const warnings: string[] = [];
  const { shift, staff, policy } = input;
  if (!input.assignmentId.trim() || !staff.id.trim()) errors.push("Assignment and staff identifiers are required.");
  if (staff.employmentStatus !== "ACTIVE") errors.push("Inactive staff cannot be assigned to a shift.");
  if (staff.organizationId !== shift.organizationId || staff.propertyId !== shift.propertyId) {
    errors.push("Staff member and shift must belong to the same organization and property.");
  }
  const staffSkills = new Set(staff.skillCodes);
  for (const skill of shift.requiredSkillCodes) {
    if (!staffSkills.has(skill)) errors.push(`Staff member does not hold required skill: ${skill}.`);
  }
  if (!Number.isSafeInteger(policy.minimumRestMinutes) || policy.minimumRestMinutes < 0) {
    errors.push("Minimum rest period must be a non-negative safe integer in minutes.");
  }
  if (policy.maximumMinutesInSevenDays !== undefined &&
      (!Number.isSafeInteger(policy.maximumMinutesInSevenDays) || policy.maximumMinutesInSevenDays <= 0)) {
    errors.push("Maximum seven-day work time must be a positive safe integer in minutes.");
  }
  if (errors.length) return { errors, warnings, assignable: false };

  const shiftStart = Date.parse(shift.startAt), shiftEnd = Date.parse(shift.endAt);
  for (const leave of input.leavePeriods) {
    if (leave.staffId !== staff.id || leave.propertyId !== shift.propertyId || leave.status === "REJECTED") continue;
    if (!validInterval(leave.startAt, leave.endAt)) {
      if (leave.status === "APPROVED") errors.push(`Approved leave ${leave.id} has an invalid interval; resolve it before assignment.`);
      else warnings.push(`Pending leave ${leave.id} has an invalid interval and needs review.`);
      continue;
    }
    if (overlaps(shiftStart, shiftEnd, Date.parse(leave.startAt), Date.parse(leave.endAt))) {
      if (leave.status === "APPROVED") errors.push(`Shift overlaps approved leave ${leave.id}.`);
      else warnings.push(`Shift overlaps pending leave request ${leave.id}.`);
    }
  }

  const relevantAssignments: ShiftAssignment[] = [];
  for (const existing of input.existingAssignments) {
    if (existing.staffId !== staff.id || existing.id === input.assignmentId) continue;
    if (!validInterval(existing.startAt, existing.endAt)) {
      errors.push(`Existing assignment ${existing.id} has an invalid interval; resolve it before assigning more work.`);
      continue;
    }
    relevantAssignments.push(existing);
    const existingStart = Date.parse(existing.startAt), existingEnd = Date.parse(existing.endAt);
    if (overlaps(shiftStart, shiftEnd, existingStart, existingEnd)) {
      errors.push(`Shift overlaps existing assignment ${existing.id}.`);
      continue;
    }
    const restMinutes = existingEnd <= shiftStart
      ? (shiftStart - existingEnd) / 60_000
      : (existingStart - shiftEnd) / 60_000;
    if (restMinutes < policy.minimumRestMinutes) {
      errors.push(`Shift violates the configured minimum rest period after/before assignment ${existing.id}.`);
    }
  }

  if (policy.maximumMinutesInSevenDays !== undefined) {
    const windowStart = shiftStart, windowEnd = shiftStart + SEVEN_DAYS_MS;
    const scheduledMinutes = relevantAssignments.reduce((total, assignment) =>
      total + intersectionMinutes(Date.parse(assignment.startAt), Date.parse(assignment.endAt), windowStart, windowEnd), 0);
    const proposedMinutes = intersectionMinutes(shiftStart, shiftEnd, windowStart, windowEnd);
    if (scheduledMinutes + proposedMinutes > policy.maximumMinutesInSevenDays) {
      errors.push("Assignment would exceed the configured maximum work minutes in the seven-day window starting at this shift.");
    }
  }

  return Object.freeze({ errors: Object.freeze(errors), warnings: Object.freeze(warnings), assignable: errors.length === 0 });
}

export function createShiftAssignment(input: {
  assignmentId: string;
  shift: WorkforceShift;
  staff: WorkforceStaff;
  existingAssignments: readonly ShiftAssignment[];
  leavePeriods: readonly LeavePeriod[];
  policy: ShiftAssignmentPolicy;
}): ShiftAssignment {
  const assessment = assessShiftAssignment(input);
  if (!assessment.assignable) throw new Error(assessment.errors.join(" "));
  return Object.freeze({
    id: input.assignmentId,
    shiftId: input.shift.id,
    staffId: input.staff.id,
    propertyId: input.shift.propertyId,
    startAt: input.shift.startAt,
    endAt: input.shift.endAt,
  });
}

export function assessShiftCoverage(input: {
  shift: WorkforceShift;
  assignments: readonly ShiftAssignment[];
  staff: readonly WorkforceStaff[];
  minimumHeadcount: number;
}): Readonly<{ assignedHeadcount: number; missingSkills: readonly string[]; errors: readonly string[]; covered: boolean }> {
  const errors: string[] = [];
  if (!Number.isSafeInteger(input.minimumHeadcount) || input.minimumHeadcount < 0) errors.push("Minimum shift headcount must be a non-negative safe integer.");
  const staffById = new Map(input.staff.map((member) => [member.id, member]));
  const assigned = input.assignments.filter((assignment) =>
    assignment.shiftId === input.shift.id && assignment.propertyId === input.shift.propertyId);
  const activeAssigned = assigned.filter((assignment) => staffById.get(assignment.staffId)?.employmentStatus === "ACTIVE");
  if (new Set(activeAssigned.map((assignment) => assignment.staffId)).size !== activeAssigned.length) {
    errors.push("A staff member cannot be counted more than once toward the same shift.");
  }
  const assignedHeadcount = new Set(activeAssigned.map((assignment) => assignment.staffId)).size;
  if (assignedHeadcount < input.minimumHeadcount) errors.push("Shift does not meet its minimum staffing headcount.");
  const missingSkills = input.shift.requiredSkillCodes.filter((skill) =>
    !activeAssigned.some((assignment) => staffById.get(assignment.staffId)?.skillCodes.includes(skill)));
  if (missingSkills.length) errors.push("Shift is missing one or more required skills.");
  return Object.freeze({
    assignedHeadcount,
    missingSkills: Object.freeze(missingSkills),
    errors: Object.freeze(errors),
    covered: errors.length === 0,
  });
}
