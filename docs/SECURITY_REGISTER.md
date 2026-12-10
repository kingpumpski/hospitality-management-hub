# Security Register

| ID | Risk/control | Initial state | Required treatment |
|---|---|---|---|
| SEC-001 | Tenant isolation | Not implemented in observed schema | Trusted server context, tenant foreign keys, PostgreSQL RLS, adversarial tests |
| SEC-002 | Authentication/session security | Not observed | Secure session lifecycle, MFA options, revocation and rate limits |
| SEC-003 | Authorization | Not observed | Deny-by-default RBAC/ABAC at every server boundary |
| SEC-004 | Guest and staff PII | Global guest/staff fields | Data classification, field-level access, retention and export controls |
| SEC-005 | Reservation integrity | No concurrency-safe overlap guard observed | Transactional availability check plus database-enforced strategy |
| SEC-006 | Destructive cascades | Property/Guest relations cascade | Replace with restricted deletion/archival for operational history |
| SEC-007 | Auditability | Not observed | Append-only audit events for financial and privileged actions |
| SEC-008 | Payment security | Not observed | Provider tokenization/hosted collection; never store PAN/CVV |
| SEC-009 | Secrets | No environment template inspected | Secret manager, server-only env validation, rotation |
| SEC-010 | File/document access | Not observed | Private object storage, short-lived authorized access and malware checks |
| SEC-011 | API abuse | No API layer observed | Schema validation, rate limits, idempotency and safe errors |
| SEC-012 | AI data/tool safety | Not observed | Permission-filtered retrieval, prompt-injection defenses and human approval |

## Security gates
- Tenant and outlet isolation must be tested on PostgreSQL with realistic roles.
- RLS policies must be verified with application and non-owner database roles.
- Background jobs, caches, exports, realtime subscriptions and document downloads must carry trusted tenant scope.
- Financial actions require maker-checker where policy dictates and immutable audit history.
- No certification or legal compliance claim without independent evidence.
