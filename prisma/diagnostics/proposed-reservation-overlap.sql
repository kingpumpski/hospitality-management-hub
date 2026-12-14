-- Reservation room-overlap invariant for disposable PostgreSQL CI only.
-- This is NOT a production migration. Reconcile the authoritative schema,
-- existing reservations, deployment roles and rollback plan before adapting it.

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Reservation"
  ADD CONSTRAINT "Reservation_room_no_overlapping_blocking_stays"
  EXCLUDE USING gist (
    "roomId" WITH =,
    tsrange("checkIn", "checkOut", '[)') WITH &&
  )
  WHERE (
    "roomId" IS NOT NULL
    AND status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN')
  );
