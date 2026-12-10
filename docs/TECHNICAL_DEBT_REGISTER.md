# Technical Debt Register

| ID | Finding | Impact | Priority | Remediation |
|---|---|---|---|---|
| TD-001 | Entire dashboard and multiple modules live in one client page | High coupling and difficult testing | P0 | Extract shell, route segments and bounded module workspaces |
| TD-002 | Dashboard and module rows use hard-coded illustrative values | Operational misrepresentation risk | P0 | Label demo fixtures; introduce typed server query contracts and real persistence |
| TD-003 | Navigation items are incomplete and controls are inert | Broken user journeys | P0 | Route-based navigation and interaction inventory |
| TD-004 | Prisma schema lacks tenant and identity foundation | Critical security/data ownership gap | P0 | Design baseline schema and migration plan before feature expansion |
| TD-005 | No migrations visible | Deployment/reproducibility risk | P0 | Establish migration history on a clean PostgreSQL database |
| TD-006 | No API/application service layer visible | Business logic cannot be safely reused | P1 | Add server-side use-case and repository boundaries |
| TD-007 | Reservation overlap protection absent | Double-booking risk | P1 | Concurrency-safe booking service and database constraint/locking |
| TD-008 | Cascading deletes can remove guest/property-linked history | Data loss risk | P1 | Archival/retention and restricted delete semantics |
| TD-009 | No automated tests or CI visible | Regression risk | P1 | Unit, integration, tenant, financial and E2E suites |
| TD-010 | No design token architecture or module design packages | Visual consistency/modularity gap | P1 | Shared semantic tokens plus module-level themes/layouts |
| TD-011 | No auth, RBAC/ABAC, audit or notifications observed | Enterprise control gap | P0 | Build platform foundation before sensitive workflows |
| TD-012 | No error/empty/offline/access-denied states standardized | UX reliability gap | P2 | Shared state components and module acceptance tests |

## Remediation rule
Do not resolve a P0 risk with a frontend-only workaround. Prioritize tenant/security and data integrity before broad feature creation.
