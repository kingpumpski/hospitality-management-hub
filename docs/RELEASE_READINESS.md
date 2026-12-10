# Release Readiness

Current status: **Not production ready — baseline assessment only.**

| Gate | Status | Evidence required |
|---|---|---|
| Architecture and bounded contexts | Planned | ADRs, dependency map, module contracts |
| Build/type/lint | Not assessed | Clean install and recorded CI output |
| PostgreSQL migrations | Blocked | Clean database migration and representative-data upgrade |
| Tenant isolation/RLS | Not implemented | Cross-tenant negative test suite |
| Authentication/MFA/session | Not assessed | Auth security tests |
| Authorization | Not implemented | Permission matrix and server-side tests |
| Financial integrity | Not implemented | Balanced journal and reconciliation tests |
| Reservation concurrency | Not implemented | Concurrent booking tests |
| Module-specific UI | In progress | Route-by-route functional and responsive checks |
| Accessibility | Not assessed | WCAG 2.2 AA audit and automated checks |
| Offline POS | Not implemented | Disconnect/restart/replay test evidence |
| Integrations | Not implemented | Provider contract and webhook tests |
| Observability | Not implemented | Logs, metrics, traces and alert validation |
| Backup/restore | Not implemented | Successful isolated restoration drill |
| Security review | Not assessed | Threat model, dependency scan and penetration test |
| Performance/load | Not assessed | Defined workload and measured p95/load results |
| Documentation | In progress | Verified runbooks, API and deployment docs |

A gate may move to Verified only when evidence is attached. No production-readiness claim is permitted while critical security, data-integrity, migration or recovery gates remain open.
