# Maker-checker approval policy

The provider- and persistence-independent approval policy supplies a common control for purchase orders, supplier invoices, refunds, material stock adjustments, journal drafts and other privileged actions.

- Each request snapshots organization/property scope, resource identity, requester, eligible approvers and required approval quorum.
- The requester cannot be an eligible approver or decide their own request. Approvers must be active members of the same organization and explicitly included in the routing snapshot.
- Decisions are single-use per approver. A rejection terminates the request; approval is reached only when the configured quorum is met.
- Every transition increments a version. Persistence adapters must use compare-and-swap/optimistic concurrency against that version and append an immutable audit event in the same transaction.
- Only the requester may cancel a draft or pending request. Terminal requests cannot be changed through this policy.
- Timestamps require explicit timezone offsets. Approval routing is supplied by the caller; this policy does not infer financial thresholds, legal sign-off requirements or job titles.
- This is a deterministic domain policy, not a workflow engine or database integration. Production use still requires tenant-scoped authorization, durable request/decision tables, unique constraints, transactional audit/outbox, idempotency, notification delivery and tests against the approved database baseline.
