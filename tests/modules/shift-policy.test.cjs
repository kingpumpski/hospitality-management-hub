/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const policy = require("../../.workforce-build/modules/workforce/shift-policy.js");
const shift = (overrides = {}) => ({
  id: "shift-1", organizationId: "org-1", propertyId: "property-1",
  startAt: "2026-12-12T07:00:00Z", endAt: "2026-12-12T15:00:00Z",
  requiredSkillCodes: ["FRONT_DESK"], ...overrides,
});
const staff = (overrides = {}) => ({
  id: "staff-1", organizationId: "org-1", propertyId: "property-1",
  employmentStatus: "ACTIVE", skillCodes: ["FRONT_DESK", "CASH_HANDLING"], ...overrides,
});
const assignment = (id, startAt, endAt, overrides = {}) => ({
  id, shiftId: "shift-1", staffId: "staff-1", propertyId: "property-1", startAt, endAt, ...overrides,
});
const policyConfig = (overrides = {}) => ({ minimumRestMinutes: 660, ...overrides });

test("accepts a qualified active staff member for a property shift", () => {
  const assessment = policy.assessShiftAssignment({
    assignmentId: "assignment-1", shift: shift(), staff: staff(),
    existingAssignments: [], leavePeriods: [], policy: policyConfig(),
  });
  assert.equal(assessment.assignable, true);
  assert.deepEqual(assessment.errors, []);
  const created = policy.createShiftAssignment({
    assignmentId: "assignment-1", shift: shift(), staff: staff(),
    existingAssignments: [], leavePeriods: [], policy: policyConfig(),
  });
  assert.equal(created.staffId, "staff-1");
});

test("rejects inactive, cross-property and under-skilled staff", () => {
  const base = { assignmentId: "assignment-1", shift: shift(), existingAssignments: [], leavePeriods: [], policy: policyConfig() };
  assert.ok(policy.assessShiftAssignment({ ...base, staff: staff({ employmentStatus: "INACTIVE" }) }).errors.some((e) => e.includes("Inactive")));
  assert.ok(policy.assessShiftAssignment({ ...base, staff: staff({ propertyId: "property-2" }) }).errors.some((e) => e.includes("same organization and property")));
  assert.ok(policy.assessShiftAssignment({ ...base, staff: staff({ skillCodes: [] }) }).errors.some((e) => e.includes("required skill")));
});

test("approved leave blocks assignment while pending leave is a warning", () => {
  const leave = (status) => ({
    id: "leave-1", staffId: "staff-1", propertyId: "property-1",
    startAt: "2026-12-12T00:00:00Z", endAt: "2026-12-13T00:00:00Z", status,
  });
  const base = { assignmentId: "assignment-1", shift: shift(), staff: staff(), existingAssignments: [], policy: policyConfig() };
  const approved = policy.assessShiftAssignment({ ...base, leavePeriods: [leave("APPROVED")] });
  assert.equal(approved.assignable, false);
  assert.ok(approved.errors.some((e) => e.includes("approved leave")));
  const pending = policy.assessShiftAssignment({ ...base, leavePeriods: [leave("PENDING")] });
  assert.equal(pending.assignable, true);
  assert.equal(pending.warnings.length, 1);
  assert.equal(policy.assessShiftAssignment({ ...base, leavePeriods: [leave("REJECTED")] }).warnings.length, 0);
});

test("rejects overlapping assignments and insufficient rest", () => {
  const base = { assignmentId: "assignment-new", shift: shift(), staff: staff(), leavePeriods: [], policy: policyConfig() };
  const overlap = assignment("old", "2026-12-12T12:00:00Z", "2026-12-12T18:00:00Z");
  assert.ok(policy.assessShiftAssignment({ ...base, existingAssignments: [overlap] }).errors.some((e) => e.includes("overlaps")));
  const shortRest = assignment("old", "2026-12-11T22:00:00Z", "2026-12-12T00:00:00Z");
  assert.ok(policy.assessShiftAssignment({ ...base, existingAssignments: [shortRest] }).errors.some((e) => e.includes("minimum rest")));
});

test("applies the configured seven-day work-minute cap", () => {
  const existing = [
    assignment("a", "2026-12-12T15:00:00Z", "2026-12-12T23:00:00Z"),
    assignment("b", "2026-12-13T07:00:00Z", "2026-12-13T15:00:00Z"),
    assignment("c", "2026-12-14T07:00:00Z", "2026-12-14T15:00:00Z"),
    assignment("d", "2026-12-15T07:00:00Z", "2026-12-15T15:00:00Z"),
    assignment("e", "2026-12-16T07:00:00Z", "2026-12-16T15:00:00Z"),
  ];
  const assessment = policy.assessShiftAssignment({
    assignmentId: "new", shift: shift(), staff: staff(), existingAssignments: existing,
    leavePeriods: [], policy: policyConfig({ minimumRestMinutes: 0, maximumMinutesInSevenDays: 47 * 60 }),
  });
  assert.ok(assessment.errors.some((e) => e.includes("maximum work minutes")));
});

test("assesses shift headcount and required skill coverage", () => {
  const currentShift = shift();
  const members = [
    staff(),
    staff({ id: "staff-2", skillCodes: ["CASH_HANDLING"] }),
    staff({ id: "inactive", employmentStatus: "INACTIVE", skillCodes: ["FRONT_DESK"] }),
  ];
  const assignments = [
    assignment("a", currentShift.startAt, currentShift.endAt),
    assignment("b", currentShift.startAt, currentShift.endAt, { staffId: "staff-2" }),
    assignment("c", currentShift.startAt, currentShift.endAt, { staffId: "inactive" }),
  ];
  const coverage = policy.assessShiftCoverage({ shift: currentShift, assignments, staff: members, minimumHeadcount: 2 });
  assert.equal(coverage.covered, true);
  const underCovered = policy.assessShiftCoverage({
    shift: shift({ requiredSkillCodes: ["FRONT_DESK", "NIGHT_AUDIT"] }),
    assignments: [assignments[0]], staff: members, minimumHeadcount: 2,
  });
  assert.equal(underCovered.covered, false);
  assert.deepEqual(underCovered.missingSkills, ["NIGHT_AUDIT"]);
});

test("fails closed on malformed existing assignment intervals", () => {
  const result = policy.assessShiftAssignment({
    assignmentId: "new", shift: shift(), staff: staff(),
    existingAssignments: [assignment("bad", "not-a-date", "2026-12-12T05:00:00Z")],
    leavePeriods: [], policy: policyConfig(),
  });
  assert.equal(result.assignable, false);
  assert.ok(result.errors.some((e) => e.includes("invalid interval")));
});
