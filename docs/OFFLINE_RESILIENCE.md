# Offline and reconnection architecture

## Delivered foundation
- A service worker is registered at the application root.
- Only same-origin static assets are cached. API, authentication, REST, mutation, and navigation requests are deliberately excluded.
- Static cache entries are refreshed from the network and stale cache versions are cleaned up on activation.
- The workspace shell exposes browser connectivity changes and automatically updates its status when the browser reports an online/offline transition.

## Safety boundary
This is an offline-resilience foundation, not yet full offline transaction processing. A browser's `navigator.onLine` flag indicates network-interface availability; it does not prove that the application API or database is reachable. The status indicator therefore says "Network available", not "Server synchronized". No business operation is marked complete while offline, and no financial, inventory, reservation, payment, or guest record is silently queued or replayed.

## Required next stage: durable offline workflows
1. Add a same-origin authenticated connectivity probe with bounded timeout and backoff; distinguish offline, reconnecting, API reachable, and degraded service.
2. Introduce an IndexedDB outbox for explicitly approved offline-capable commands. Persist command ID, tenant/property scope, actor/session binding, schema version, creation time, expiry, and idempotency key.
3. Encrypt sensitive local data where feasible, minimize cached guest/payment data, and clear tenant-scoped data on sign-out, tenant switch, session expiry, or device revocation.
4. Synchronize with exponential backoff and jitter, bounded concurrency, retry classification, idempotency enforcement, and dead-letter/conflict review.
5. Revalidate authorization, tenant membership, pricing, stock, room availability, payment status, and business invariants on the server at replay time. Never trust client timestamps or cached permissions.
6. Use explicit conflict policies per domain. Financial posting, payment capture/refund, stock adjustments, check-in/out, and room assignment require server-authoritative resolution and may require user confirmation.
7. Present per-item states: saved locally, waiting to sync, syncing, synchronized, needs attention, rejected/expired. Do not show a local save as a posted transaction.
8. Add Playwright tests for offline startup, network interruption during edits, reconnect, duplicate replay, expired session, tenant switch, concurrent edits, and partial synchronization.

## Release criteria
Full offline support must not be advertised until IndexedDB persistence, secure session handling, replay idempotency, server-side authorization, conflict handling, and end-to-end reconnect tests are implemented. Service worker caching must never include authenticated HTML, API responses, tokens, payment data, or guest records.
