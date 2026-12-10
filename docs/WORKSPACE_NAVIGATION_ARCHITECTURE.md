# Route-backed workspace architecture

## Route contract
- The module registry is the single source of truth for module keys, canonical paths, labels, design profiles, business-type applicability, dependencies and permission identifiers.
- The catch-all App Router page resolves a canonical path through `getModuleByRoute`; unknown paths use the framework not-found response.
- `generateStaticParams` enumerates all registered module routes so each workspace has a concrete route at build time.
- The shared `WorkspaceShell` provides a consistent platform frame and real Next.js links for the overview and all registered workspaces.
- Each module route receives its own design-profile class while retaining shared semantic layout tokens.

## Interaction contract
- The overview cards and navigation entries are links to registered routes, not local state toggles.
- The module route's dependency links navigate to the dependency workspace.
- The platform overview link returns to the root route.
- There are no placeholder action buttons in the new navigation shell.
- No transaction is claimed to be operational merely because its workspace route exists.

## Module readiness boundary
A route is an entry point, not proof that the module's business operations are implemented. Before exposing create, edit, approve, post, pay, refund, receive-stock, check-in, close-period or similar actions, implement and test:
1. Authenticated server-side identity and tenant/property scope.
2. Permission checks at the server/service boundary.
3. Input schemas and domain invariants.
4. Transactional persistence and concurrency protection.
5. Audit/event records and idempotency where relevant.
6. User-visible success, validation, conflict and failure states.
7. Automated tests for authorization, normal flows and failure paths.

## Current limitations
The workspace route pages are architectural shells. They intentionally disclose that operational screens and transactions remain pending. No operational sample records or fake KPI values are shown as live business data.
