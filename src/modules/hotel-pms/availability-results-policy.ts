export type AvailabilityRoomRecord = { id: string; number: string; floor: number | null; type: string; operationalStatus: string; reservationWindowAvailable: boolean; reservationConflicts: unknown[] };
export type AvailabilityRoomFilters = { query?: string; availability?: "CLEAR" | "CONFLICT" | ""; sortBy?: "room" | "floor" | "status" };
/** Filters and sorts only records already loaded by the current availability query. */
export function filterAndSortAvailabilityRooms<T extends AvailabilityRoomRecord>(rooms: readonly T[], filters: AvailabilityRoomFilters = {}): T[] {
 const query = filters.query?.trim().toLocaleLowerCase() ?? "";
 const filtered = rooms.filter((room) => {
  const matchesQuery = !query || [room.number, room.type, room.floor === null ? "" : String(room.floor), room.operationalStatus, room.reservationWindowAvailable ? "no reservation conflict clear" : "has reservation conflict"].some((value) => value.toLocaleLowerCase().includes(query));
  const matchesAvailability = !filters.availability || (filters.availability === "CLEAR" && room.reservationWindowAvailable) || (filters.availability === "CONFLICT" && !room.reservationWindowAvailable);
  return matchesQuery && matchesAvailability;
 });
 return [...filtered].sort((a,b) => {
  if (filters.sortBy === "floor") {
   if (a.floor === null && b.floor !== null) return 1;
   if (a.floor !== null && b.floor === null) return -1;
   return (a.floor ?? 0)-(b.floor ?? 0) || a.number.localeCompare(b.number,undefined,{numeric:true,sensitivity:"base"});
  }
  if (filters.sortBy === "status") return a.operationalStatus.localeCompare(b.operationalStatus) || a.number.localeCompare(b.number,undefined,{numeric:true,sensitivity:"base"});
  return a.number.localeCompare(b.number,undefined,{numeric:true,sensitivity:"base"});
 });
}
