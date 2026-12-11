# Architecture Status

## Observed implementation
The repository is currently a very small Next.js App Router MVP. The dashboard, navigation state, illustrative records, chart SVG and module table are concentrated in `src/app/page.tsx`. Global styling lives in `src/app/globals.css`. Prisma is configured for PostgreSQL, but the schema currently covers only seven hospitality models and does not include tenant ownership, identity, roles, permissions, payments, orders, inventory, accounting or audit infrastructure.

## Target bounded contexts
| Context | Owns | Depends on |
|---|---|---|
| Platform & tenancy | tenant, organization, brand, region, property, outlet, terminal, entitlements | identity primitives |
| Identity & access | users, memberships, roles, permissions, sessions, MFA | tenancy |
| Property configuration | business type, locale, currency, timezone, policies | tenancy |
| Catalog & pricing | products, menus, modifiers, price books, tax rules | property config |
| Orders & POS | orders, items, table sessions, tickets, receipts | catalog, identity |
| Payments & billing | payment intents, provider references, refunds, settlements, invoices | orders |
| Finance | chart of accounts, journals, periods, cash sessions, reconciliation | billing |
| Inventory & procurement | stock items, lots, movements, recipes, suppliers, POs, receipts | property config |
| Restaurant service | tables, floor plans, reservations, service sessions | orders, CRM |
| Accommodation | room types, rooms, reservations, stays, folios | CRM, billing |
| Kitchen & production | production plans, tickets, batches, quality records | catalog, inventory |
| Workforce | employees, schedules, attendance, leave, training | identity, tenancy |
| CRM & guest experience | customer/guest profiles, consent, loyalty, complaints | identity, tenancy |
| Housekeeping & laundry | room tasks, inspections, linen movement | accommodation |
| Events & catering | enquiries, venues, packages, event orders, staffing | orders, inventory |
| Facilities & safety | assets, work orders, inspections, HACCP evidence | procurement |
| Workflow & approvals | versioned definitions, instances, tasks, decisions | identity, events |
| Notifications & messaging | templates, preferences, delivery, messages | identity, events |
| Documents | metadata, secure object references, retention, exports | identity, audit |
| Reporting & AI | governed metrics, projections, recommendations | all contexts through read models |
| Integrations | provider adapters, webhooks, API credentials, sync runs | platform contracts |
| SaaS administration | plans, entitlements, metering, platform support | tenancy, billing |

## Required platform contracts
- Tenant context is established and validated server-side; client-supplied tenant IDs are never authorization evidence.
- Every tenant-owned record is scoped to tenant and, where relevant, organization/property/outlet.
- Cross-context writes occur through owning application services.
- Domain events are versioned, tenant-scoped, idempotent and delivered through an outbox.
- Money uses integer minor units or database Decimal with explicit currency precision; never binary floating point.
- Operational records use explicit lifecycle state machines and append-only financial/audit history.
- Provider integrations are ports/adapters and cannot leak provider-specific payloads into domain models.
- Module activation validates dependencies and entitlements; suspension supports read-only access and never deletes business data.

## Design architecture
Use shared semantic tokens and primitives with module-specific themes and layouts. Avoid independent CSS systems and arbitrary hard-coded colors. Module design packages should export a manifest, navigation, routes, dashboard widgets, permissions, status definitions, and theme token overrides.

## Known architecture risks
1. Single large client component couples dashboard and navigation.
2. Static data is visually convincing but not backed by persistence.
3. No tenant isolation or authentication exists in the observed schema.
4. Property/Guest relationships are global rather than tenant-scoped.
5. Reservation overlap is not prevented by a database exclusion constraint or equivalent concurrency-safe rule.
6. Cascading deletes from Property/Guest can destroy operational history.
7. Staff email is globally unique rather than scoped through an identity model.
8. No migrations are present in the inspected tree.
9. No automated tests or CI are present in the inspected tree.
10. No module registry or capability entitlement mechanism exists yet.


## Frontend engineering contract (GHOP frontend foundation branch)

The frontend is a presentation and interaction layer over explicit module contracts. It must not become a second source of business truth.

- **Design tokens:** shared semantic colors, spacing, control sizing, radii, elevation and focus treatment live in the shared token stylesheet. Module accents are token overrides, not independent palettes.
- **Reusable patterns:** module workspaces should use shared page toolbars, form grids, field hints/errors, alerts, empty states, table overflow wrappers and visually-hidden utility patterns before adding module-specific primitives.
- **Accessibility:** every interactive control needs a programmatic name, keyboard operation and visible focus. Status changes and result counts use appropriate live/status semantics. Reduced-motion and forced-colors modes are supported.
- **Responsive behavior:** layouts must reflow without page-level horizontal scrolling; wide data tables may scroll inside a labelled container. Controls remain usable at touch sizes on narrow screens.
- **Data integrity:** loading, error, empty, permission-denied and stale/offline states must remain distinct. Never display sample values as live operational data. A disabled or unavailable integration must not be represented as a successful action.
- **Forms:** client validation improves feedback but never replaces server validation. Field errors are associated with their controls; destructive and financial actions require explicit confirmation and server-side authorization when implemented.
- **Navigation:** route and active-module identity come from the typed registry. Search and local UI state do not confer access. Server authorization remains authoritative.
- **Testing:** each reusable component and workflow receives unit or component coverage; critical navigation and operational journeys receive browser-level coverage. CI must pass on the exact pull-request head before merge.

The frontend foundation branch introduces shared accessibility, responsive, form, alert, empty-state and table primitives. It does not claim that module-specific workflows, authentication, persistence or transactions are complete.
