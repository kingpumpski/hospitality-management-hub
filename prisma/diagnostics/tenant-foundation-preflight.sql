-- GHOP tenant-foundation preflight.
-- READ ONLY: run only after the database owner confirms this is the authoritative
-- target. The script does not create, alter, delete, or backfill any records.
BEGIN TRANSACTION READ ONLY;

SELECT
  current_database() AS database_name,
  current_user AS database_user,
  current_schema() AS current_schema,
  version() AS postgres_version;

-- Inventory the application and Prisma migration tables without assuming
-- that the current database has the expected schema or migration baseline.
SELECT
  table_schema,
  table_name
FROM information_schema.tables
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
  AND (
    table_name IN (
      'Property', 'Organization', 'ExternalIdentity',
      'OrganizationMembership', 'PropertyMembership',
      'Role', 'Permission', 'RolePermission', 'RoleAssignment',
      'AuditEvent', 'OutboxEvent', '_prisma_migrations'
    )
    OR table_name ILIKE '%migration%'
  )
ORDER BY table_schema, table_name;

-- Inspect the current Property shape. This reveals whether organizationId
-- exists; it does not infer ownership for legacy rows.
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'Property'
ORDER BY ordinal_position;

-- Show migration history only if Prisma's migration table exists.
SELECT
  to_regclass('public._prisma_migrations') IS NOT NULL
    AS prisma_migrations_table_present;

-- Review row-level security status for tenant/security tables that exist.
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN (
    'Property', 'Organization', 'OrganizationMembership',
    'PropertyMembership', 'Role', 'RolePermission',
    'RoleAssignment', 'AuditEvent', 'OutboxEvent'
  )
ORDER BY c.relname;

-- Conditional diagnostics avoid referencing GHOP tables that may not exist.
DO $preflight$
DECLARE
  property_has_org boolean;
  property_total bigint;
  property_assigned bigint;
  assignment_invalid bigint;
  migration_rows bigint;
  unfinished_migrations bigint;
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public._prisma_migrations' INTO migration_rows;
    EXECUTE 'SELECT count(*) FROM public._prisma_migrations
      WHERE finished_at IS NULL AND rolled_back_at IS NULL'
      INTO unfinished_migrations;
    RAISE NOTICE 'Prisma migration records: %, unfinished/unrolled-back records: %',
      migration_rows, unfinished_migrations;
  ELSE
    RAISE NOTICE 'public._prisma_migrations is absent; migration history must be established from the database owner and deployment records.';
  END IF;

  IF to_regclass('public."Property"') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'Property'
        AND column_name = 'organizationId'
    ) INTO property_has_org;

    EXECUTE 'SELECT count(*) FROM public."Property"' INTO property_total;
    IF property_has_org THEN
      EXECUTE 'SELECT count(*) FROM public."Property" WHERE "organizationId" IS NOT NULL'
        INTO property_assigned;
      RAISE NOTICE 'Property rows: %, with organizationId: %, without organizationId: %',
        property_total, property_assigned, property_total - property_assigned;
    ELSE
      RAISE NOTICE 'Property rows: %. organizationId column is absent; no ownership mapping was inferred.',
        property_total;
    END IF;
  ELSE
    RAISE NOTICE 'public.Property is absent; property ownership diagnostic skipped.';
  END IF;

  IF to_regclass('public."RoleAssignment"') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public."RoleAssignment"
      WHERE ("organizationMembershipId" IS NULL) =
            ("propertyMembershipId" IS NULL)'
      INTO assignment_invalid;
    RAISE NOTICE 'RoleAssignment rows violating exactly-one-target rule: %',
      assignment_invalid;
  ELSE
    RAISE NOTICE 'public.RoleAssignment is absent; role assignment diagnostic skipped.';
  END IF;
END
$preflight$;

-- Review existing constraints/indexes by name and definition for the
-- tenant foundation tables. Confirm actual scope/uniqueness coverage.
SELECT
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN (
    'Property', 'OrganizationMembership', 'PropertyMembership',
    'Role', 'RoleAssignment', 'OutboxEvent'
  )
ORDER BY tablename, indexname;

COMMIT;
