# ADR-0001: Modular Monolith and Distinct Module Experiences

- Status: Accepted
- Date: 2026-12-10

## Context
GHOP must support many hospitality business types and large multi-property groups. The repository currently uses Next.js, React, TypeScript and Prisma and is a small MVP. Premature microservices would add operational complexity before domain boundaries and transaction rules are stable.

## Decision
Retain the existing Next.js/TypeScript application and evolve it into a modular monolith. Establish bounded contexts, explicit ownership, application contracts and event-driven integration. Extract services only when measured scaling, isolation or team ownership needs justify it.

Each module receives a dedicated route namespace, workspace layout, navigation grouping, signature operational components and module-specific design token overrides. Shared platform services and semantic design primitives remain consistent.

## Consequences
- Faster coherent delivery and simpler local development.
- Stronger boundaries must be enforced through code organization, dependency rules and tests.
- Shared database does not mean shared write ownership.
- Module designs can differ substantially without fragmenting identity, accessibility or platform navigation.
- Database migrations and tenant isolation must be designed before operational expansion.
