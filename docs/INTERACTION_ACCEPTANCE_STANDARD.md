# Interaction and navigation acceptance standard

## Non-negotiable rule

Every visible interactive control must perform a complete, understandable action. A control that is decorative, has no handler, points to a placeholder, silently does nothing, or suggests a successful server-side write without persistence is a defect.

## Required behavior by control type

- Navigation links: navigate to a real route, preserve expected workspace context, expose active state, and support browser back/forward.
- Create actions: open a validated form, enforce permissions and business rules, show field-level errors, prevent duplicate submissions, persist through an authenticated server action/API, and show a durable success or failure result.
- Record rows: open a real detail route or accessible detail panel; do not render inert row buttons.
- Search: search the active workspace's authorized dataset, support clear/reset, empty states, and keyboard operation.
- Notifications: open a notification centre, mark read/unread through a persisted action, and navigate to the referenced record.
- Profile and settings: open functional account/settings destinations; destructive actions require confirmation and authorization.
- Filters and selectors: update the displayed dataset and communicate the active filter.
- External links: use a verified destination, safe target behavior, and meaningful accessible text.
- Export/print: generate the requested artifact from authorized data and report errors; never expose data outside the user's scope.
- Disabled controls: explain why the action is unavailable and how it can be enabled. Do not use disabled styling as a substitute for an unimplemented handler.

## Completion evidence

A control is complete only when an automated test covers its behavior and the action is verified against the relevant API/service, including authorization and failure cases. UI-only state changes are prototypes, not completed business operations.

## Current dashboard audit

The original dashboard still contains illustrative, client-only data and several controls that are not yet backed by complete workflows: global search, notification button, profile menu, settings, add-record actions, and record-row detail actions. These are explicitly tracked as unfinished. The next UI tranche must replace these with route-backed workspaces and authenticated server operations. No sample record or local-only state update may be represented as a durable business transaction.

## Release gate

Do not mark the platform production-ready or merge a release that contains visible inert controls, dead links, placeholder routes, unverified external destinations, or unpersisted actions presented as saved business records.
