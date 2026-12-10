# Global Hospitality Operations Platform — Master Plan

## Product contract
Build one internationally extensible hospitality platform for hotels, resorts, restaurants, bars, pubs, clubs, cafeterias, catering operators, event venues and multi-brand groups. Organizations activate only the modules they need. The platform is a modular monolith first; service extraction requires measured justification.

## Non-negotiable priorities
1. Data integrity and tenant isolation.
2. Correct domain rules and financial integrity.
3. Operational reliability and recoverability.
4. Maintainable bounded contexts and explicit dependencies.
5. Distinct, task-appropriate module experiences on one shared design system.
6. Accessibility, responsive behavior and internationalization.
7. Measured performance, observability and automation.

## Repository baseline (2026-12-10)
- Default branch: main.
- Framework: Next.js App Router, React, TypeScript, Tailwind CSS.
- Persistence: Prisma configured for PostgreSQL.
- Current app: one client-rendered dashboard at `src/app/page.tsx`.
- Current data model: Property, Guest, Room, Reservation, RestaurantTable, TableBooking and StaffMember.
- No migration directory, API routes, authentication implementation, test suite, CI workflow, or backend service layer was visible in the inspected repository tree.
- Existing dashboard includes hard-coded illustrative records and KPI values. These must not be represented as live operational data.
- Existing navigation switches local component state; several controls are presentational or incomplete.
- No verified production database connection or runtime test execution was available during this repository-only inspection.

## Architecture direction
Adopt a modular monolith with explicit layers:
- Presentation: module-specific route layouts and component systems.
- Application: use cases, commands, queries and orchestration.
- Domain: entities, value objects, policies and state transitions.
- Infrastructure: Prisma repositories, queues, storage and provider adapters.
- Platform: identity, tenancy, authorization, audit, events, notifications, documents, configuration and observability.

Each bounded context owns its business entities and write operations. Cross-module collaboration uses application contracts and versioned domain events, not direct table mutation by unrelated modules.

## Delivery sequence
### Foundation (must precede operational expansion)
1. Repository and runtime verification; pin compatible dependency versions.
2. Architecture decisions, shared domain primitives and module manifest/registry.
3. Tenant/organization/property hierarchy and trusted tenant context.
4. Identity, session management, RBAC/ABAC, scoped permissions and audit.
5. PostgreSQL migration baseline, constraints, RLS and migration CI.
6. Shared design tokens, accessibility primitives, shell and module workspace framework.
7. API validation, error model, idempotency, event outbox and background job conventions.

### Commercial core
8. Catalog/menu, pricing and tax configuration.
9. Orders, POS, table sessions, kitchen routing and receipts.
10. Payment adapter contracts, payment state machine and reconciliation.
11. Cash/shift management and double-entry ledger.
12. Inventory, recipes, production, procurement and supplier matching.

### Hospitality contexts
13. Restaurant, bar, pub, club and cafeteria experiences.
14. Hotel PMS, reservations, front desk, folios and room inventory.
15. Housekeeping, laundry, room service and guest requests.
16. Events, catering, venue/equipment scheduling.
17. Facilities, maintenance, asset management and food safety.

### People, customer and enterprise operations
18. HR, attendance, rosters, leave, training and payroll preparation.
19. CRM, loyalty, memberships, complaints and guest experience.
20. Workflow, approvals, notifications, messaging and document management.
21. Franchise, subscription and platform administration.

### Intelligence and global readiness
22. Reporting data model, dashboards and scheduled exports.
23. Permission-filtered AI decision support with human approval.
24. Offline POS outbox/sync, device abstraction and integrations.
25. Localization, currency, jurisdiction adapters and Ghana profile.
26. Security, performance, recovery, accessibility and production verification.

## Module experience principle
Every module gets a dedicated visual grammar and operational workspace, not merely a different accent color. Each module specification must define:
- Primary user and jobs-to-be-done.
- Navigation and information architecture.
- Signature dashboard and operational canvas.
- Task-specific interaction patterns.
- Forms, tables, calendars, boards, maps or floor plans as appropriate.
- Status vocabulary and lifecycle visualization.
- Empty, loading, error, offline, permission-denied and success states.
- Mobile/tablet/desktop behavior and keyboard accessibility.
- Module token overrides constrained by shared semantic tokens.
- Shared shell, identity, notifications, command palette and global search.

## Completion policy
A feature is Verified only when code, persistence, authorization, audit behavior and automated tests support it. Planned, mocked, seeded and illustrative content must be labeled. Production readiness requires evidence, not page count.
