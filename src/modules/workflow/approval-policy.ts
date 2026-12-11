export type ApprovalStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type ApprovalDecision = Readonly<{
  actorId: string;
  decision: "APPROVE" | "REJECT";
  decidedAt: string;
  comment?: string;
}>;
export type ApprovalRequest = Readonly<{
  id: string;
  organizationId: string;
  propertyId?: string;
  resourceType: string;
  resourceId: string;
  requestedBy: string;
  eligibleApproverIds: readonly string[];
  requiredApprovals: number;
  status: ApprovalStatus;
  version: number;
  submittedAt?: string;
  decisions: readonly ApprovalDecision[];
}>;
export type ApprovalActor = Readonly<{ id: string; organizationId: string; active: boolean }>;

const instantPattern = /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,3})?(?:Z|[+-]\\d{2}:\\d{2})$/;
function validInstant(value: string): boolean {
  return instantPattern.test(value) && Number.isFinite(Date.parse(value));
}
function uniqueNonBlank(values: readonly string[]): boolean {
  return values.every((value) => typeof value === "string" && value.trim().length > 0)
    && new Set(values).size === values.length;
}

/** Validate the immutable approval routing snapshot before a request is submitted. */
export function validateApprovalRequest(request: ApprovalRequest): string[] {
  const errors: string[] = [];
  if (![request.id, request.organizationId, request.resourceType, request.resourceId, request.requestedBy].every((value) => value.trim())) {
    errors.push("Approval, organization, resource and requester identifiers are required.");
  }
  if (request.propertyId !== undefined && !request.propertyId.trim()) errors.push("Property identifier cannot be blank.");
  if (!uniqueNonBlank(request.eligibleApproverIds) || request.eligibleApproverIds.length === 0) {
    errors.push("At least one unique, non-blank eligible approver is required.");
  }
  if (request.eligibleApproverIds.includes(request.requestedBy)) {
    errors.push("The requester cannot be included in the eligible approver list.");
  }
  if (!Number.isSafeInteger(request.requiredApprovals) || request.requiredApprovals < 1
    || request.requiredApprovals > request.eligibleApproverIds.length) {
    errors.push("Required approval count must be between one and the number of eligible approvers.");
  }
  if (!Number.isSafeInteger(request.version) || request.version < 0) errors.push("Approval version must be a non-negative safe integer.");
  if (!["DRAFT", "PENDING", "APPROVED", "REJECTED", "CANCELLED"].includes(request.status)) errors.push("Approval status is invalid.");
  const actors = new Set<string>();
  for (const [index, decision] of request.decisions.entries()) {
    if (!request.eligibleApproverIds.includes(decision.actorId) || actors.has(decision.actorId)) {
      errors.push(`Decision ${index + 1}: actor must be an eligible approver with no prior decision.`);
    }
    actors.add(decision.actorId);
    if (!validInstant(decision.decidedAt)) errors.push(`Decision ${index + 1}: decision time must be an ISO instant with an explicit timezone.`);
    if (decision.comment !== undefined && decision.comment.length > 2000) errors.push(`Decision ${index + 1}: comment cannot exceed 2000 characters.`);
  }
  if (request.submittedAt !== undefined && !validInstant(request.submittedAt)) errors.push("Submission time must be an ISO instant with an explicit timezone.");
  return errors;
}

export function submitApprovalRequest(request: ApprovalRequest, submittedAt: string): ApprovalRequest {
  const errors = validateApprovalRequest(request);
  if (errors.length) throw new Error(errors.join(" "));
  if (request.status !== "DRAFT" || request.decisions.length !== 0) throw new Error("Only an undecided draft approval request can be submitted.");
  if (!validInstant(submittedAt)) throw new Error("Submission time must be an ISO instant with an explicit timezone.");
  return Object.freeze({ ...request, status: "PENDING", submittedAt, version: request.version + 1 });
}

/** Record one maker-checker decision. The caller must persist this with optimistic concurrency. */
export function recordApprovalDecision(
  request: ApprovalRequest,
  actor: ApprovalActor,
  expectedVersion: number,
  decision: "APPROVE" | "REJECT",
  decidedAt: string,
  comment?: string,
): ApprovalRequest {
  const errors = validateApprovalRequest(request);
  if (errors.length) throw new Error(errors.join(" "));
  if (request.status !== "PENDING") throw new Error("Only pending approval requests can receive a decision.");
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion !== request.version) {
    throw new Error("Approval request version conflict; reload before deciding.");
  }
  if (!actor.id.trim() || !actor.active || actor.organizationId !== request.organizationId) {
    throw new Error("Approver must be an active member of the same organization.");
  }
  if (actor.id === request.requestedBy) throw new Error("The requester cannot approve or reject their own request.");
  if (!request.eligibleApproverIds.includes(actor.id)) throw new Error("Actor is not an eligible approver for this request.");
  if (request.decisions.some((entry) => entry.actorId === actor.id)) throw new Error("An approver may decide only once per request.");
  if (!validInstant(decidedAt)) throw new Error("Decision time must be an ISO instant with an explicit timezone.");
  if (comment !== undefined && comment.length > 2000) throw new Error("Decision comment cannot exceed 2000 characters.");
  if (decision !== "APPROVE" && decision !== "REJECT") throw new Error("Approval decision is invalid.");

  const decisions = Object.freeze([...request.decisions, Object.freeze({
    actorId: actor.id, decision, decidedAt, ...(comment === undefined ? {} : { comment }),
  })]);
  const approvals = decisions.filter((entry) => entry.decision === "APPROVE").length;
  return Object.freeze({
    ...request,
    decisions,
    status: decision === "REJECT" ? "REJECTED" : approvals >= request.requiredApprovals ? "APPROVED" : "PENDING",
    version: request.version + 1,
  });
}

export function cancelApprovalRequest(
  request: ApprovalRequest,
  actorId: string,
  expectedVersion: number,
): ApprovalRequest {
  const errors = validateApprovalRequest(request);
  if (errors.length) throw new Error(errors.join(" "));
  if (request.status !== "DRAFT" && request.status !== "PENDING") throw new Error("Only draft or pending requests can be cancelled.");
  if (actorId !== request.requestedBy) throw new Error("Only the requester may cancel this approval request.");
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion !== request.version) {
    throw new Error("Approval request version conflict; reload before cancelling.");
  }
  return Object.freeze({ ...request, status: "CANCELLED", version: request.version + 1 });
}
