# Feature Catalogue and Module Design Contracts

## Shared platform capabilities
Tenant and organization administration; identity and access; scoped permissions; capability registry; audit; event outbox; workflow; notifications; documents; global search; command palette; localization; feature entitlements; integration management; observability; reporting governance.

## Business modules and signature experiences
| Module | Core capabilities | Distinct design/workspace |
|---|---|---|
| Executive command centre | Cross-property KPIs, exceptions, trends, approvals | Editorial KPI canvas, configurable cards, drill-down and alerts |
| Property administration | Properties, outlets, departments, terminals, policies | Hierarchy explorer and configuration studio |
| Restaurant | Floor plans, tables, waitlist, reservations, seat/course ordering | Interactive floor-plan canvas and service timeline |
| POS & orders | Dine-in, takeaway, delivery, room service, splits, voids, refunds | High-contrast touch-first transaction workspace |
| Bar | Tabs, rounds, bottle service, pours, keg/batch tracking | Tab rail, round timeline and beverage stock cockpit |
| Pub | Unified food/beverage tabs and kitchen/bar routing | Hybrid service board |
| Club | Guest lists, entry, VIP, memberships, cover charges | Door/guest-list control desk and event timeline |
| Cafeteria | Queue tickets, meal plans, batch service, pickup | Queue-first production and pickup board |
| Hotel PMS | Rooms, rates, availability, reservations, stays, folios | Reservation tape/calendar and room inventory grid |

### Current PMS implementation slice
- Read-only room availability API at `GET /api/v1/properties/{propertyId}/rooms/availability`.
- Requires the `pms.rooms.view` permission and a verified property membership in the active organization.
- Requires explicit-timezone ISO 8601 `checkIn` and `checkOut` values; check-out is exclusive for overlap calculations.
- Reports only room identifiers/status and reservation time conflicts; it does not expose guest details or create reservations.
- Reservation creation remains gated on tenant-safe guest identity, PostgreSQL double-booking protection and migration verification.
| Front desk | Check-in/out, room assignment, guest requests | Reception desk with arrival/departure lanes |
| Housekeeping | Room tasks, cleaning, inspections, readiness | Room-status board with task queues |

### Current housekeeping implementation slice
- Read-only room status board at `GET /api/v1/properties/{propertyId}/housekeeping/rooms`.
- Requires `housekeeping.rooms.view` and verified property membership in the active organization.
- Returns room status counts and explicit lanes for clean, dirty, in-progress, inspection and out-of-service rooms.
- Does not claim to create housekeeping tasks, assign attendants, run checklists or transition room states; those require a dedicated task/work-order model and audited write workflow.
| Laundry | Linen inventory, batches, provider dispatch, loss | Batch and linen movement tracker |
| Room service | Guest orders, dispatch, delivery proof, folio posting | Delivery dispatch board |
| Kitchen & production | KDS, prep batches, recipes, quality and temperatures | Ticket lanes, prep timeline and production board |
| Inventory | Stock, lots, expiry, counts, transfers, valuation | Stock ledger and warehouse/location views |
| Procurement | Suppliers, requisitions, quotes, PO, GRN, three-way match | Procurement pipeline and comparison workspace |
| Finance | GL, AP/AR, cash, bank, budgets, close, reconciliation | Ledger-first finance workspace with exception queues |
| HR & workforce | Employee lifecycle, attendance, rosters, leave, training | People directory plus shift calendar |
| CRM & loyalty | Profiles, consent, segments, points, rewards, complaints | Guest 360 timeline and loyalty studio |
| Events & catering | Enquiries, quotations, venue, packages, staffing, profitability | Event timeline, venue planner and run sheet |
| Facilities & maintenance | Assets, preventive/corrective work, parts, downtime | Asset health board and maintenance scheduler |
| Food safety & compliance | HACCP, temperatures, allergens, recalls, CAPA, licences | Inspection checklist and evidence register |
| Workflow & approvals | Rules, maker-checker, delegation, escalations | Visual workflow designer and approval inbox |
| Notifications & messaging | In-app, email, SMS, push, channels and delivery tracking | Unified communications inbox |
| Documents | Secure files, templates, retention, e-signature adapters, exports | Document register and review queue |
| Reporting & analytics | KPI definitions, report builder, scheduled delivery | Analytical workbench and drill-through |
| AI assistant | Forecasts, anomalies, explanations and recommendations | Evidence-backed copilot with human-confirmation actions |
| Integrations & devices | Provider adapters, webhooks, printers, terminals, APIs | Integration health console and device registry |
| Subscription/franchise | Plans, metering, entitlements, brand controls | SaaS control plane and franchise hierarchy |
| Sustainability | Food waste, energy, water, resource metrics | Sustainability scorecard and trend analysis |

## Module definition checklist
Every module manifest must include a stable key, display name, purpose, supported business types, dependencies, routes, navigation, permission keys, owned entities, domain events, dashboard contributions, report definitions, integration ports, feature flags, activation/suspension policy and design package.

## Module design contract
A module must define its own:
1. Workspace layout and information hierarchy.
2. Navigation grouping and contextual actions.
3. Signature operational component (floor plan, room grid, kanban, calendar, ledger, queue, etc.).
4. Color/token override using shared semantic token names.
5. Typography hierarchy and density profile.
6. Status colors mapped to shared semantic meanings.
7. Form patterns and validation.
8. Table/card/board interaction patterns.
9. Responsive adaptations.
10. Empty/loading/error/offline/denied/success states.
11. Keyboard and screen-reader behavior.
12. User-role-specific dashboard composition.

## Shared visual foundations
Shared shell, typography scale, spacing scale, focus ring, elevation, borders, icon system, motion rules, accessibility primitives, form controls, date/time and money formatting. Module tokens may specialize accent, surface treatment, density and layout but cannot redefine semantic success/warning/danger meanings.


### Database-independent module planning preview
- The platform overview includes an offline module planner that filters registered modules by business type.
- Operators can select intended workspaces and inspect the transitive dependency set in dependency-first order.
- The planner is a non-persistent design aid: it does not activate entitlements, assign permissions, save tenant configuration or create operational records.
- Final activation remains an authenticated tenant-administration workflow and is intentionally not simulated while the database and identity provider are disconnected.


## Additional operational policy foundations

The events, facilities and food-safety bounded contexts now have independently testable domain policies:

- Events: venue-resource conflict checks and controlled enquiry-to-completion lifecycle.
- Facilities: manager-controlled approval/assignment and assigned-technician work-order execution.
- Food safety: configurable temperature-limit assessment and independent corrective-action verification.

These are domain foundations, not yet complete operational screens or persisted transactions. They must be connected to tenant-scoped APIs, database entities, audit/outbox transactions and role-aware interfaces before operators can use them against live property records.
