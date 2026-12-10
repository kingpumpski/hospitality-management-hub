# Database diagnostics

Run `tenant-foundation-preflight.sql` only after the database owner confirms the authoritative PostgreSQL target and grants read access.

The script runs in a read-only transaction. It inventories existing tables/columns, Prisma migration table presence, RLS flags, legacy property ownership counts, role-assignment target cardinality, role-scope/tenant consistency and current indexes. It deliberately does not backfill ownership, create constraints, change RLS, or apply migrations.

Capture the output and review it with the database owner before preparing any migration. Do not paste connection strings, passwords, access tokens or other secrets into issues or chat.

A zero count for unassigned properties is not itself proof of correct ownership; compare the records to authoritative business records. A non-zero count must be reconciled explicitly before making `Property.organizationId` mandatory.
