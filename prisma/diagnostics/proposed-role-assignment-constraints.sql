-- GHOP role assignment integrity constraints for disposable PostgreSQL CI.
-- This is NOT a production migration. Review the verified migration baseline,
-- existing data and rollback strategy before adapting it into a real migration.

ALTER TABLE "Role"
  ADD CONSTRAINT "Role_scope_tenant_consistency"
  CHECK (
    ("scope"::text = 'PLATFORM' AND "organizationId" IS NULL)
    OR
    ("scope"::text IN ('ORGANIZATION', 'PROPERTY') AND "organizationId" IS NOT NULL)
  );

ALTER TABLE "RoleAssignment"
  ADD CONSTRAINT "RoleAssignment_exactly_one_scope_target"
  CHECK (
    ("organizationMembershipId" IS NOT NULL AND "propertyMembershipId" IS NULL)
    OR
    ("organizationMembershipId" IS NULL AND "propertyMembershipId" IS NOT NULL)
  );

-- PostgreSQL UNIQUE treats NULL values as distinct; this closes the global
-- role-key gap left by the nullable organizationId compound unique index.
CREATE UNIQUE INDEX "Role_global_key_unique"
  ON "Role" ("key")
  WHERE "organizationId" IS NULL;

CREATE OR REPLACE FUNCTION ghop_assert_role_assignment_valid(p_assignment_id text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_assignment record;
  v_org_id text;
  v_org_status text;
  v_org_started_at timestamptz;
  v_org_ended_at timestamptz;
  v_property_org_id text;
  v_property_status text;
  v_property_started_at timestamptz;
  v_property_ended_at timestamptz;
BEGIN
  SELECT
    ra.id,
    ra."organizationMembershipId",
    ra."propertyMembershipId",
    r.scope::text AS role_scope,
    r."organizationId" AS role_organization_id
  INTO v_assignment
  FROM "RoleAssignment" ra
  JOIN "Role" r ON r.id = ra."roleId"
  WHERE ra.id = p_assignment_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_assignment.role_scope = 'PLATFORM' THEN
    RAISE EXCEPTION 'Platform roles require a platform principal'
      USING ERRCODE = '23514', CONSTRAINT = 'RoleAssignment_platform_principal_required';
  END IF;

  IF v_assignment."organizationMembershipId" IS NOT NULL THEN
    IF v_assignment.role_scope <> 'ORGANIZATION' THEN
      RAISE EXCEPTION 'Organization membership requires an ORGANIZATION role'
        USING ERRCODE = '23514', CONSTRAINT = 'RoleAssignment_organization_scope';
    END IF;

    SELECT om."organizationId", om.status::text, om."startedAt", om."endedAt"
    INTO v_org_id, v_org_status, v_org_started_at, v_org_ended_at
    FROM "OrganizationMembership" om
    WHERE om.id = v_assignment."organizationMembershipId";

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Organization membership target does not exist'
        USING ERRCODE = '23503', CONSTRAINT = 'RoleAssignment_organization_membership_fk';
    END IF;

    IF v_org_status <> 'ACTIVE'
       OR v_org_started_at > CURRENT_TIMESTAMP
       OR (v_org_ended_at IS NOT NULL AND v_org_ended_at <= CURRENT_TIMESTAMP) THEN
      RAISE EXCEPTION 'Role assignments require an active organization membership'
        USING ERRCODE = '23514', CONSTRAINT = 'RoleAssignment_active_organization_membership';
    END IF;

    IF v_assignment.role_organization_id IS DISTINCT FROM v_org_id THEN
      RAISE EXCEPTION 'Role and organization membership belong to different organizations'
        USING ERRCODE = '23514', CONSTRAINT = 'RoleAssignment_organization_tenant_match';
    END IF;

    RETURN;
  END IF;

  IF v_assignment."propertyMembershipId" IS NOT NULL THEN
    IF v_assignment.role_scope <> 'PROPERTY' THEN
      RAISE EXCEPTION 'Property membership requires a PROPERTY role'
        USING ERRCODE = '23514', CONSTRAINT = 'RoleAssignment_property_scope';
    END IF;

    SELECT
      om."organizationId",
      om.status::text,
      om."startedAt",
      om."endedAt",
      p."organizationId",
      pm.status::text,
      pm."startedAt",
      pm."endedAt"
    INTO
      v_org_id,
      v_org_status,
      v_org_started_at,
      v_org_ended_at,
      v_property_org_id,
      v_property_status,
      v_property_started_at,
      v_property_ended_at
    FROM "PropertyMembership" pm
    JOIN "OrganizationMembership" om ON om.id = pm."organizationMembershipId"
    JOIN "Property" p ON p.id = pm."propertyId"
    WHERE pm.id = v_assignment."propertyMembershipId";

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Property membership target or its parent does not exist'
        USING ERRCODE = '23503', CONSTRAINT = 'RoleAssignment_property_membership_fk';
    END IF;

    IF v_org_status <> 'ACTIVE'
       OR v_org_started_at > CURRENT_TIMESTAMP
       OR (v_org_ended_at IS NOT NULL AND v_org_ended_at <= CURRENT_TIMESTAMP)
       OR v_property_status <> 'ACTIVE'
       OR v_property_started_at > CURRENT_TIMESTAMP
       OR (v_property_ended_at IS NOT NULL AND v_property_ended_at <= CURRENT_TIMESTAMP) THEN
      RAISE EXCEPTION 'Role assignments require active organization and property memberships'
        USING ERRCODE = '23514', CONSTRAINT = 'RoleAssignment_active_property_membership';
    END IF;

    IF v_assignment.role_organization_id IS DISTINCT FROM v_org_id
       OR v_property_org_id IS DISTINCT FROM v_org_id THEN
      RAISE EXCEPTION 'Role, membership and property must belong to the same organization'
        USING ERRCODE = '23514', CONSTRAINT = 'RoleAssignment_property_tenant_match';
    END IF;

    RETURN;
  END IF;

  RAISE EXCEPTION 'Role assignment must have exactly one tenant membership target'
    USING ERRCODE = '23514', CONSTRAINT = 'RoleAssignment_exactly_one_scope_target';
END;
$$;

CREATE OR REPLACE FUNCTION ghop_role_assignment_validate_trigger()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM ghop_assert_role_assignment_valid(NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER "RoleAssignment_validate_scope"
  BEFORE INSERT OR UPDATE OF "roleId", "organizationMembershipId", "propertyMembershipId"
  ON "RoleAssignment"
  FOR EACH ROW
  EXECUTE FUNCTION ghop_role_assignment_validate_trigger();

CREATE OR REPLACE FUNCTION ghop_role_revalidate_assignments()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_assignment_id text;
BEGIN
  FOR v_assignment_id IN
    SELECT id FROM "RoleAssignment" WHERE "roleId" = NEW.id
  LOOP
    PERFORM ghop_assert_role_assignment_valid(v_assignment_id);
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "Role_revalidate_assignments"
  AFTER UPDATE OF "scope", "organizationId"
  ON "Role"
  FOR EACH ROW
  EXECUTE FUNCTION ghop_role_revalidate_assignments();

CREATE OR REPLACE FUNCTION ghop_organization_membership_revalidate_assignments()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_assignment_id text;
BEGIN
  FOR v_assignment_id IN
    SELECT id
    FROM "RoleAssignment"
    WHERE "organizationMembershipId" = NEW.id
    UNION
    SELECT ra.id
    FROM "RoleAssignment" ra
    JOIN "PropertyMembership" pm ON pm.id = ra."propertyMembershipId"
    WHERE pm."organizationMembershipId" = NEW.id
  LOOP
    PERFORM ghop_assert_role_assignment_valid(v_assignment_id);
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "OrganizationMembership_revalidate_assignments"
  AFTER UPDATE OF "organizationId", "status", "startedAt", "endedAt"
  ON "OrganizationMembership"
  FOR EACH ROW
  EXECUTE FUNCTION ghop_organization_membership_revalidate_assignments();

CREATE OR REPLACE FUNCTION ghop_property_membership_revalidate_assignments()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_assignment_id text;
BEGIN
  FOR v_assignment_id IN
    SELECT id FROM "RoleAssignment" WHERE "propertyMembershipId" = NEW.id
  LOOP
    PERFORM ghop_assert_role_assignment_valid(v_assignment_id);
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "PropertyMembership_revalidate_assignments"
  AFTER UPDATE OF "organizationMembershipId", "propertyId", "status", "startedAt", "endedAt"
  ON "PropertyMembership"
  FOR EACH ROW
  EXECUTE FUNCTION ghop_property_membership_revalidate_assignments();

CREATE OR REPLACE FUNCTION ghop_property_revalidate_assignments()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_assignment_id text;
BEGIN
  FOR v_assignment_id IN
    SELECT ra.id
    FROM "RoleAssignment" ra
    JOIN "PropertyMembership" pm ON pm.id = ra."propertyMembershipId"
    WHERE pm."propertyId" = NEW.id
  LOOP
    PERFORM ghop_assert_role_assignment_valid(v_assignment_id);
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "Property_revalidate_role_assignments"
  AFTER UPDATE OF "organizationId"
  ON "Property"
  FOR EACH ROW
  EXECUTE FUNCTION ghop_property_revalidate_assignments();
