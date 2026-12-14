-- GHOP tenant RLS candidate for disposable PostgreSQL CI only.
-- Do not apply to production until the authoritative DB baseline, all query
-- paths, service roles, tenant context propagation and rollback plan are reviewed.

DO $role$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghop_app') THEN
    CREATE ROLE ghop_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$role$;

DO $worker_role$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghop_worker') THEN
    CREATE ROLE ghop_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$worker_role$;

DO $notification_role$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ghop_notification_worker') THEN
    CREATE ROLE ghop_notification_worker NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$notification_role$;

GRANT USAGE ON SCHEMA public TO ghop_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO ghop_app;
GRANT INSERT, UPDATE ON "Property" TO ghop_app;
GRANT INSERT, UPDATE ON "HousekeepingTask" TO ghop_app;
GRANT INSERT, UPDATE ON "WorkflowDefinition", "WorkflowInstance", "WorkflowTask" TO ghop_app;
GRANT UPDATE ON "Notification" TO ghop_app;
REVOKE INSERT ON "Notification" FROM ghop_app;
GRANT INSERT ON "Role", "RolePermission", "AuditEvent", "OutboxEvent" TO ghop_app;
REVOKE ALL ON "ModuleEventInbox" FROM ghop_app;
GRANT USAGE ON SCHEMA public TO ghop_worker;
GRANT SELECT, UPDATE ON "OutboxEvent" TO ghop_worker;
GRANT SELECT, INSERT, UPDATE ON "ModuleEventInbox" TO ghop_worker;
GRANT USAGE ON SCHEMA public TO ghop_notification_worker;
GRANT SELECT ON "OrganizationMembership", "Property" TO ghop_notification_worker;
GRANT SELECT, INSERT ON "Notification" TO ghop_notification_worker;

CREATE OR REPLACE FUNCTION ghop_current_organization_id()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.current_organization_id', true), '')
$$;

ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Organization" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Organization_tenant_isolation" ON "Organization"
  FOR SELECT TO ghop_app
  USING (id = ghop_current_organization_id());

ALTER TABLE "ExternalIdentity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExternalIdentity" FORCE ROW LEVEL SECURITY;
-- ExternalIdentity is queried only during verified issuer/subject resolution.
-- Tenant membership projections use identityId and do not expose other identities' contact fields.

CREATE POLICY "ExternalIdentity_verified_claim_lookup" ON "ExternalIdentity"
  FOR SELECT TO ghop_app
  USING (
    ghop_current_organization_id() IS NULL
    AND "issuer" = NULLIF(current_setting('app.current_identity_issuer', true), '')
    AND "subject" = NULLIF(current_setting('app.current_identity_subject', true), '')
  );

CREATE OR REPLACE FUNCTION ghop_current_identity_id()
RETURNS text
LANGUAGE sql
STABLE
AS $identity$
  SELECT id
  FROM "ExternalIdentity"
  WHERE "issuer" = NULLIF(current_setting('app.current_identity_issuer', true), '')
    AND "subject" = NULLIF(current_setting('app.current_identity_subject', true), '')
  LIMIT 1
$identity$;

CREATE OR REPLACE FUNCTION ghop_current_actor_identity_id()
RETURNS text
LANGUAGE sql
STABLE
AS $actor$
  SELECT NULLIF(current_setting('app.current_identity_id', true), '')
$actor$;

CREATE POLICY "Organization_verified_membership_lookup" ON "Organization"
  FOR SELECT TO ghop_app
  USING (
    ghop_current_organization_id() IS NULL
    AND EXISTS (
      SELECT 1
      FROM "OrganizationMembership" om
      WHERE om."organizationId" = "Organization".id
        AND om."identityId" = ghop_current_identity_id()
    )
  );

ALTER TABLE "OrganizationMembership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrganizationMembership" FORCE ROW LEVEL SECURITY;
CREATE POLICY "OrganizationMembership_tenant_isolation" ON "OrganizationMembership"
  FOR ALL TO ghop_app
  USING ("organizationId" = ghop_current_organization_id())
  WITH CHECK ("organizationId" = ghop_current_organization_id());

CREATE POLICY "OrganizationMembership_verified_identity_lookup" ON "OrganizationMembership"
  FOR SELECT TO ghop_app
  USING (ghop_current_organization_id() IS NULL AND "identityId" = ghop_current_identity_id());

CREATE POLICY "OrganizationMembership_notification_worker_lookup" ON "OrganizationMembership"
  FOR SELECT TO ghop_notification_worker
  USING (
    "organizationId" = ghop_current_organization_id()
    AND "status" = 'ACTIVE'::"MembershipStatus"
  );

ALTER TABLE "Property" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Property" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Property_tenant_isolation" ON "Property"
  FOR ALL TO ghop_app
  USING ("organizationId" = ghop_current_organization_id())
  WITH CHECK ("organizationId" = ghop_current_organization_id());

CREATE POLICY "Property_notification_worker_lookup" ON "Property"
  FOR SELECT TO ghop_notification_worker
  USING ("organizationId" = ghop_current_organization_id());

ALTER TABLE "PropertyMembership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PropertyMembership" FORCE ROW LEVEL SECURITY;
CREATE POLICY "PropertyMembership_tenant_isolation" ON "PropertyMembership"
  FOR ALL TO ghop_app
  USING (
    EXISTS (
      SELECT 1
      FROM "OrganizationMembership" om
      JOIN "Property" p ON p.id = "PropertyMembership"."propertyId"
      WHERE om.id = "PropertyMembership"."organizationMembershipId"
        AND om."organizationId" = ghop_current_organization_id()
        AND p."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM "OrganizationMembership" om
      JOIN "Property" p ON p.id = "PropertyMembership"."propertyId"
      WHERE om.id = "PropertyMembership"."organizationMembershipId"
        AND om."organizationId" = ghop_current_organization_id()
        AND p."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "Role" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Role" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Role_tenant_isolation" ON "Role"
  FOR ALL TO ghop_app
  USING ("organizationId" = ghop_current_organization_id())
  WITH CHECK ("organizationId" = ghop_current_organization_id());

ALTER TABLE "Permission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Permission" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Permission_catalog_read" ON "Permission"
  FOR SELECT TO ghop_app
  USING (true);

ALTER TABLE "RolePermission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RolePermission" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RolePermission_tenant_isolation" ON "RolePermission"
  FOR ALL TO ghop_app
  USING (
    EXISTS (
      SELECT 1 FROM "Role" r
      WHERE r.id = "RolePermission"."roleId"
        AND r."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Role" r
      WHERE r.id = "RolePermission"."roleId"
        AND r."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "RoleAssignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RoleAssignment" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RoleAssignment_tenant_isolation" ON "RoleAssignment"
  FOR ALL TO ghop_app
  USING (
    (
      "organizationMembershipId" IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM "OrganizationMembership" om
        WHERE om.id = "RoleAssignment"."organizationMembershipId"
          AND om."organizationId" = ghop_current_organization_id()
      )
    )
    OR
    (
      "propertyMembershipId" IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM "PropertyMembership" pm
        JOIN "OrganizationMembership" om ON om.id = pm."organizationMembershipId"
        JOIN "Property" p ON p.id = pm."propertyId"
        WHERE pm.id = "RoleAssignment"."propertyMembershipId"
          AND om."organizationId" = ghop_current_organization_id()
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
  )
  WITH CHECK (
    (
      "organizationMembershipId" IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM "OrganizationMembership" om
        WHERE om.id = "RoleAssignment"."organizationMembershipId"
          AND om."organizationId" = ghop_current_organization_id()
      )
    )
    OR
    (
      "propertyMembershipId" IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM "PropertyMembership" pm
        JOIN "OrganizationMembership" om ON om.id = pm."organizationMembershipId"
        JOIN "Property" p ON p.id = pm."propertyId"
        WHERE pm.id = "RoleAssignment"."propertyMembershipId"
          AND om."organizationId" = ghop_current_organization_id()
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
  );

ALTER TABLE "Room" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Room" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Room_tenant_isolation" ON "Room"
  FOR ALL TO ghop_app
  USING (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "Room"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "Room"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "HousekeepingTask" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "HousekeepingTask" FORCE ROW LEVEL SECURITY;
CREATE POLICY "HousekeepingTask_tenant_isolation" ON "HousekeepingTask"
  FOR ALL TO ghop_app
  USING (
    "organizationId" = ghop_current_organization_id()
    AND EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "HousekeepingTask"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    "organizationId" = ghop_current_organization_id()
    AND EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "HousekeepingTask"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "Reservation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Reservation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Reservation_tenant_isolation" ON "Reservation"
  FOR ALL TO ghop_app
  USING (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "Reservation"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "Reservation"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "RestaurantTable" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RestaurantTable" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RestaurantTable_tenant_isolation" ON "RestaurantTable"
  FOR ALL TO ghop_app
  USING (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "RestaurantTable"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "RestaurantTable"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "TableBooking" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TableBooking" FORCE ROW LEVEL SECURITY;
CREATE POLICY "TableBooking_tenant_isolation" ON "TableBooking"
  FOR ALL TO ghop_app
  USING (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "TableBooking"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "TableBooking"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "StaffMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StaffMember" FORCE ROW LEVEL SECURITY;
CREATE POLICY "StaffMember_tenant_isolation" ON "StaffMember"
  FOR ALL TO ghop_app
  USING (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "StaffMember"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "Property" p
      WHERE p.id = "StaffMember"."propertyId"
        AND p."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditEvent" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AuditEvent_tenant_isolation" ON "AuditEvent"
  FOR ALL TO ghop_app
  USING ("organizationId" = ghop_current_organization_id())
  WITH CHECK ("organizationId" = ghop_current_organization_id());

ALTER TABLE "OutboxEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OutboxEvent" FORCE ROW LEVEL SECURITY;
CREATE POLICY "OutboxEvent_tenant_isolation" ON "OutboxEvent"
  FOR SELECT TO ghop_app
  USING ("organizationId" = ghop_current_organization_id());

CREATE POLICY "OutboxEvent_tenant_enqueue" ON "OutboxEvent"
  FOR INSERT TO ghop_app
  WITH CHECK ("organizationId" = ghop_current_organization_id());

CREATE POLICY "OutboxEvent_worker_access" ON "OutboxEvent"
  FOR ALL TO ghop_worker
  USING (true)
  WITH CHECK (true);

ALTER TABLE "WorkflowDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowDefinition" FORCE ROW LEVEL SECURITY;
CREATE POLICY "WorkflowDefinition_tenant_isolation" ON "WorkflowDefinition"
  FOR ALL TO ghop_app
  USING ("organizationId" = ghop_current_organization_id())
  WITH CHECK ("organizationId" = ghop_current_organization_id());

ALTER TABLE "WorkflowInstance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowInstance" FORCE ROW LEVEL SECURITY;
CREATE POLICY "WorkflowInstance_tenant_isolation" ON "WorkflowInstance"
  FOR ALL TO ghop_app
  USING (
    "organizationId" = ghop_current_organization_id()
    AND (
      "propertyId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Property" p
        WHERE p.id = "WorkflowInstance"."propertyId"
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
  )
  WITH CHECK (
    "organizationId" = ghop_current_organization_id()
    AND (
      "propertyId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Property" p
        WHERE p.id = "WorkflowInstance"."propertyId"
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
  );

ALTER TABLE "WorkflowTask"
  ADD CONSTRAINT "WorkflowTask_maker_checker_assignment_separation"
  CHECK (
    NOT "makerCheckerRequired"
    OR "assigneeIdentityId" IS NULL
    OR "assigneeIdentityId" <> "createdByIdentityId"
  );
ALTER TABLE "WorkflowTask"
  ADD CONSTRAINT "WorkflowTask_maker_checker_completion_separation"
  CHECK (
    NOT "makerCheckerRequired"
    OR "completedByIdentityId" IS NULL
    OR "completedByIdentityId" <> "createdByIdentityId"
  );
ALTER TABLE "WorkflowTask"
  ADD CONSTRAINT "WorkflowTask_terminal_requires_completion_actor"
  CHECK (
    "status" NOT IN ('COMPLETED'::"WorkflowTaskStatus", 'REJECTED'::"WorkflowTaskStatus")
    OR "completedByIdentityId" IS NOT NULL
  );

ALTER TABLE "WorkflowTask" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkflowTask" FORCE ROW LEVEL SECURITY;
CREATE POLICY "WorkflowTask_tenant_isolation" ON "WorkflowTask"
  FOR ALL TO ghop_app
  USING (
    "organizationId" = ghop_current_organization_id()
    AND (
      "propertyId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Property" p
        WHERE p.id = "WorkflowTask"."propertyId"
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
    AND EXISTS (
      SELECT 1 FROM "WorkflowInstance" wi
      WHERE wi.id = "WorkflowTask"."workflowInstanceId"
        AND wi."organizationId" = ghop_current_organization_id()
    )
  )
  WITH CHECK (
    "organizationId" = ghop_current_organization_id()
    AND (
      "propertyId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Property" p
        WHERE p.id = "WorkflowTask"."propertyId"
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
    AND EXISTS (
      SELECT 1 FROM "WorkflowInstance" wi
      WHERE wi.id = "WorkflowTask"."workflowInstanceId"
        AND wi."organizationId" = ghop_current_organization_id()
    )
  );

ALTER TABLE "ModuleEventInbox" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ModuleEventInbox" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ModuleEventInbox_worker_access" ON "ModuleEventInbox"
  FOR ALL TO ghop_worker
  USING (true)
  WITH CHECK (true);

ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Notification_recipient_tenant_isolation" ON "Notification"
  FOR ALL TO ghop_app
  USING (
    "organizationId" = ghop_current_organization_id()
    AND "recipientIdentityId" = ghop_current_actor_identity_id()
    AND (
      "propertyId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Property" p
        WHERE p.id = "Notification"."propertyId"
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
  )
  WITH CHECK (
    "organizationId" = ghop_current_organization_id()
    AND "recipientIdentityId" = ghop_current_actor_identity_id()
    AND (
      "propertyId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Property" p
        WHERE p.id = "Notification"."propertyId"
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
  );

CREATE POLICY "Notification_worker_read" ON "Notification"
  FOR SELECT TO ghop_notification_worker
  USING (
    "organizationId" = ghop_current_organization_id()
    AND EXISTS (
      SELECT 1 FROM "OrganizationMembership" om
      WHERE om."organizationId" = "Notification"."organizationId"
        AND om."identityId" = "Notification"."recipientIdentityId"
        AND om."status" = 'ACTIVE'::"MembershipStatus"
    )
    AND (
      "propertyId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Property" p
        WHERE p.id = "Notification"."propertyId"
          AND p."organizationId" = ghop_current_organization_id()
      )
    )
  );

CREATE POLICY "Notification_worker_enqueue" ON "Notification"
  FOR INSERT TO ghop_notification_worker
  WITH CHECK (
    "organizationId" = ghop_current_organization_id()
    AND EXISTS (
      SELECT 1 FROM "OrganizationMembership" om
      WHERE om."organizationId" = "Notification"."organizationId"
        AND om."identityId" = "Notification"."recipientIdentityId"
        AND om."status" = 'ACTIVE'::"MembershipStatus"
    )
    AND (
      "propertyId" IS NULL
      OR EXISTS (
        SELECT 1 FROM "Property" p
        WHERE p.id = "Notification"."propertyId"
          AND p."organizationId" = "Notification"."organizationId"
      )
    )
  );

-- Guest remains globally keyed in the legacy schema. Deny direct tenant-app
-- access until a tenant-owned guest identity model and migration are approved.
ALTER TABLE "Guest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Guest" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Guest_direct_access_blocked" ON "Guest"
  FOR ALL TO ghop_app
  USING (false)
  WITH CHECK (false);
