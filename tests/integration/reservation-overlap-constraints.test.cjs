/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

test("PostgreSQL prevents overlapping blocking reservations for the same room", { timeout: 30000 }, async () => {
  const property = await prisma.property.create({
    data: { name: "Reservation Integrity Property", type: "HOTEL" },
  });
  const guest = await prisma.guest.create({
    data: { firstName: "Reservation", lastName: "Integrity" },
  });
  const room = await prisma.room.create({
    data: { propertyId: property.id, number: "R-101", type: "STANDARD", baseRate: "100.00" },
  });
  const otherRoom = await prisma.room.create({
    data: { propertyId: property.id, number: "R-102", type: "STANDARD", baseRate: "100.00" },
  });

  const checkIn = new Date("2026-12-20T14:00:00.000Z");
  const checkOut = new Date("2026-12-22T11:00:00.000Z");
  const reservation = (roomId, start, end, status = "CONFIRMED") => prisma.reservation.create({
    data: { propertyId: property.id, guestId: guest.id, roomId, status, checkIn: start, checkOut: end, total: "200.00" },
  });

  await reservation(room.id, checkIn, checkOut, "PENDING");

  await assert.rejects(
    () => reservation(room.id, new Date("2026-12-21T09:00:00.000Z"), new Date("2026-12-23T11:00:00.000Z")),
    /Reservation_room_no_overlapping_blocking_stays|exclusion|conflict/i,
  );

  // Half-open [check-in, check-out) windows allow same-day turnover.
  await reservation(room.id, checkOut, new Date("2026-12-24T11:00:00.000Z"));
  // The same dates are valid for a different physical room.
  await reservation(otherRoom.id, checkIn, checkOut);
  // Cancelled stays do not block room inventory until reactivated.
  const cancelled = await reservation(room.id, checkIn, checkOut, "CANCELLED");
  await assert.rejects(
    () => prisma.reservation.update({ where: { id: cancelled.id }, data: { status: "CONFIRMED" } }),
    /Reservation_room_no_overlapping_blocking_stays|exclusion|conflict/i,
  );

  // Concurrent requests cannot both win the same room/time slot.
  const concurrentRoom = await prisma.room.create({
    data: { propertyId: property.id, number: "R-103", type: "STANDARD", baseRate: "100.00" },
  });
  const concurrent = await Promise.allSettled([
    reservation(concurrentRoom.id, checkIn, checkOut),
    reservation(concurrentRoom.id, checkIn, checkOut),
  ]);
  assert.equal(concurrent.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(concurrent.filter((result) => result.status === "rejected").length, 1);
});

test.after(async () => {
  await prisma.$disconnect();
});
