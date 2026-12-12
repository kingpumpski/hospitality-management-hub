"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { validateAvailabilityInput } from "@/modules/hotel-pms/availability-policy";
import { filterAndSortHousekeepingRooms } from "@/modules/housekeeping/room-board-policy";
import { filterAndSortAvailabilityRooms } from "@/modules/hotel-pms/availability-results-policy";
import { HousekeepingTaskConsole } from "@/components/housekeeping-task-console";

type PropertyOption = {
  id: string;
  name: string;
  timezone: string;
};

type ReservationConflict = {
  id: string;
  status: string;
  checkIn: string;
  checkOut: string;
};

type RoomAvailability = {
  id: string;
  number: string;
  floor: number | null;
  type: string;
  operationalStatus: string;
  reservationWindowAvailable: boolean;
  reservationConflicts: ReservationConflict[];
};

type HousekeepingRoom = {
  id: string;
  number: string;
  floor: number | null;
  type: string;
  status: string;
  lane: string;
};

type WorkspaceKind = "hotel-pms" | "housekeeping";

function errorText(code: string): string {
  switch (code) {
    case "authentication_required":
      return "Sign-in is not available yet. Configure the identity provider before using live operational data.";
    case "tenant_selection_required":
      return "Your account belongs to more than one organization. An organization selector is required before continuing.";
    case "access_denied":
      return "Your account does not have the permission required for this workspace or property.";
    case "service_unavailable":
      return "The service is currently unavailable. Check the server and database configuration.";
    case "property_not_found":
      return "The selected property was not found in your active organization.";
    default:
      return code.replaceAll("_", " ");
  }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const payload = await response.json() as Record<string, unknown>;
  if (!response.ok) {
    const code = typeof payload.error === "string" ? payload.error : "service_unavailable";
    throw new Error(errorText(code));
  }
  return payload;
}

export function OperationalWorkspace({ kind }: { kind: WorkspaceKind }) {
  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [propertyId, setPropertyId] = useState("");
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [rooms, setRooms] = useState<RoomAvailability[]>([]);
  const [housekeepingRooms, setHousekeepingRooms] = useState<HousekeepingRoom[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [availabilityQuery, setAvailabilityQuery] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<"ALL" | "CLEAR" | "CONFLICT">("ALL");
  const [availabilitySort, setAvailabilitySort] = useState<"room" | "floor" | "status">("room");
  const [housekeepingQuery, setHousekeepingQuery] = useState("");
  const [housekeepingStatus, setHousekeepingStatus] = useState("ALL");
  const [housekeepingSort, setHousekeepingSort] = useState<"room" | "floor" | "status">("room");
  const activeRequestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadProperties() {
      try {
        const response = await fetch("/api/v1/properties", {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = await readJson(response);
        const rows = Array.isArray(payload.data) ? payload.data as PropertyOption[] : [];
        setProperties(rows);
        setPropertyId(rows[0]?.id ?? "");
      } catch (cause) {
        if (!controller.signal.aborted) {
          setPropertiesError(cause instanceof Error ? cause.message : "Unable to load properties.");
        }
      } finally {
        if (!controller.signal.aborted) setPropertiesLoading(false);
      }
    }
    void loadProperties();
    return () => controller.abort();
  }, []);

  useEffect(() => () => activeRequestRef.current?.abort(), []);

  const loadWorkspaceData = useCallback(async (cursor?: string) => {
    if (!propertyId) {
      setError("Select an accessible property first.");
      return;
    }
    activeRequestRef.current?.abort();
    const controller = new AbortController();
    activeRequestRef.current = controller;
    setLoading(true);
    setError("");
    try {
      let path: string;
      if (kind === "hotel-pms") {
        const validationMessage = validateAvailabilityInput(checkIn, checkOut);
        if (validationMessage) throw new Error(validationMessage);
        const query = new URLSearchParams({ checkIn, checkOut, limit: "50" });
        if (cursor) query.set("cursor", cursor);
        path = `/api/v1/properties/${encodeURIComponent(propertyId)}/rooms/availability?${query.toString()}`;
      } else {
        const query = new URLSearchParams({ limit: "50" });
        if (cursor) query.set("cursor", cursor);
        path = `/api/v1/properties/${encodeURIComponent(propertyId)}/housekeeping/rooms?${query.toString()}`;
      }
      const response = await fetch(path, { cache: "no-store", signal: controller.signal });
      const payload = await readJson(response);
      const page = payload.page as { nextCursor?: string | null } | undefined;
      setNextCursor(page?.nextCursor ?? null);
      if (kind === "hotel-pms") {
        setRooms((current) => cursor
          ? [...current, ...(Array.isArray(payload.data) ? payload.data as RoomAvailability[] : [])]
          : (Array.isArray(payload.data) ? payload.data as RoomAvailability[] : []));
      } else {
        setHousekeepingRooms((current) => cursor
          ? [...current, ...(Array.isArray(payload.data) ? payload.data as HousekeepingRoom[] : [])]
          : (Array.isArray(payload.data) ? payload.data as HousekeepingRoom[] : []));
        setSummary(payload.summary && typeof payload.summary === "object"
          ? payload.summary as Record<string, number>
          : {});
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Unable to load workspace data.");
      }
    } finally {
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
        setLoading(false);
      }
    }
  }, [checkIn, checkOut, kind, propertyId]);

  const selectedProperty = properties.find((property) => property.id === propertyId);
  const visibleAvailabilityRooms = useMemo(() => filterAndSortAvailabilityRooms(rooms, { query: availabilityQuery, availability: availabilityFilter === "ALL" ? "" : availabilityFilter, sortBy: availabilitySort }), [availabilityFilter, availabilityQuery, availabilitySort, rooms]);
  const visibleHousekeepingRooms = useMemo(() => filterAndSortHousekeepingRooms(housekeepingRooms, {
    query: housekeepingQuery,
    status: housekeepingStatus === "ALL" ? "" : housekeepingStatus,
    sortBy: housekeepingSort,
  }), [housekeepingQuery, housekeepingRooms, housekeepingSort, housekeepingStatus]);

  if (propertiesLoading) {
    return <div className="ghop-operational-state" role="status">Loading accessible properties…</div>;
  }

  if (propertiesError) {
    return <div className="ghop-operational-state ghop-operational-error" role="alert">{propertiesError}</div>;
  }

  if (properties.length === 0) {
    return <div className="ghop-operational-state">No accessible properties were returned for this account.</div>;
  }

  return (
    <section className="ghop-operational-workspace">
      <div className="ghop-operational-toolbar">
        <label>
          <span>Property</span>
          <select value={propertyId} onChange={(event) => {
            activeRequestRef.current?.abort();
            activeRequestRef.current = null;
            setLoading(false);
            setPropertyId(event.target.value);
            setRooms([]);
            setHousekeepingRooms([]);
            setAvailabilityQuery("");
            setAvailabilityFilter("ALL");
            setAvailabilitySort("room");
            setHousekeepingQuery("");
            setHousekeepingStatus("ALL");
            setHousekeepingSort("room");
            setSummary({});
            setCheckIn("");
            setCheckOut("");
            setNextCursor(null);
            setError("");
          }}>
            {properties.map((property) => (
              <option key={property.id} value={property.id}>{property.name}</option>
            ))}
          </select>
        </label>
        <div className="ghop-operational-property-meta">
          <span>Property time zone</span>
          <strong>{selectedProperty?.timezone ?? "Not available"}</strong>
        </div>
      </div>

      {kind === "hotel-pms" ? (
        <form className="ghop-operational-query" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void loadWorkspaceData();
        }}>
          <label>
            <span>Check-in (ISO 8601 with offset)</span>
            <input value={checkIn} onChange={(event) => setCheckIn(event.target.value)} placeholder="2026-12-10T14:00:00+00:00" required />
          </label>
          <label>
            <span>Check-out (ISO 8601 with offset)</span>
            <input value={checkOut} onChange={(event) => setCheckOut(event.target.value)} placeholder="2026-12-12T11:00:00+00:00" required />
          </label>
          <button type="submit" disabled={loading}>{loading ? "Checking…" : "Check room availability"}</button>
        </form>
      ) : (
        <div className="ghop-operational-query">
          <p>The room board remains a read-only projection of room status. The task console below manages assignments and task lifecycle separately; task completion does not yet change room readiness automatically.</p>
          <button type="button" onClick={() => void loadWorkspaceData()} disabled={loading}>
            {loading ? "Loading…" : "Refresh room board"}
          </button>
        </div>
      )}

      {error ? <div className="ghop-operational-error" role="alert">{error}</div> : null}

      {kind === "hotel-pms" ? (
        <div className="ghop-operational-results">
          <div className="ghop-operational-results-heading">
            <div><h3>Room availability</h3><p>Reservation conflicts are shown without guest details.</p></div>
            <span aria-live="polite" aria-atomic="true">{visibleAvailabilityRooms.length} of {rooms.length} rooms shown on loaded pages</span>
          </div>
          {rooms.length > 0 ? (
            <div className="ghop-availability-controls" aria-label="Filter and sort loaded availability results">
              <label><span>Search rooms</span><input value={availabilityQuery} onChange={(event) => setAvailabilityQuery(event.target.value)} placeholder="Room, type, floor or status" /></label>
              <label><span>Reservation window</span><select value={availabilityFilter} onChange={(event) => setAvailabilityFilter(event.target.value as "ALL" | "CLEAR" | "CONFLICT")}><option value="ALL">All rooms</option><option value="CLEAR">No reservation conflict</option><option value="CONFLICT">Has reservation conflict</option></select></label>
              <label><span>Sort by</span><select value={availabilitySort} onChange={(event) => setAvailabilitySort(event.target.value as "room" | "floor" | "status")}><option value="room">Room number</option><option value="floor">Floor</option><option value="status">Room status</option></select></label>
              <button type="button" onClick={() => { setAvailabilityQuery(""); setAvailabilityFilter("ALL"); setAvailabilitySort("room"); }}>Clear filters</button>
            </div>
          ) : null}
          {rooms.length === 0 ? (
            <div className="ghop-operational-empty">Run an availability search to see rooms for the selected stay window.</div>
          ) : (
            <div className="ghop-operational-table-wrap">
              <table className="ghop-operational-table">
                <caption className="ghop-visually-hidden">Room availability and reservation conflicts for the selected stay window</caption>
                <thead><tr><th scope="col">Room</th><th scope="col">Type</th><th scope="col">Floor</th><th scope="col">Room status</th><th scope="col">Reservation window</th><th scope="col">Conflicts</th></tr></thead>
                <tbody>{visibleAvailabilityRooms.map((room) => (
                  <tr key={room.id}>
                    <td><strong>{room.number}</strong></td>
                    <td>{room.type}</td>
                    <td>{room.floor ?? "—"}</td>
                    <td>{room.operationalStatus.replaceAll("_", " ")}</td>
                    <td><span className={room.reservationWindowAvailable ? "ghop-state-pill available" : "ghop-state-pill occupied"}>{room.reservationWindowAvailable ? "No reservation conflict" : "Has reservation conflict"}</span></td>
                    <td>{room.reservationConflicts.length}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {rooms.length > 0 && visibleAvailabilityRooms.length === 0 ? <div className="ghop-operational-empty">No loaded rooms match these filters. Clear filters or load another page.</div> : null}
        </div>
      ) : (
        <div className="ghop-operational-results">
          <div className="ghop-operational-results-heading">
            <div><h3>Housekeeping room board</h3><p>Read-only room status lanes.</p></div>
            <span aria-live="polite" aria-atomic="true">{housekeepingRooms.length} rooms in this page</span>
          </div>
          <div className="ghop-housekeeping-summary">
            {Object.entries(summary).map(([status, count]) => (
              <div key={status}><strong>{count}</strong><span>{status.replaceAll("_", " ")}</span></div>
            ))}
          </div>
          {housekeepingRooms.length === 0 ? (
            <div className="ghop-operational-empty">Refresh the board to load room statuses for this property.</div>
          ) : (
            <div className="ghop-operational-table-wrap">
              <table className="ghop-operational-table">
                <caption className="ghop-visually-hidden">Current housekeeping room status and board lane</caption>
                <thead><tr><th scope="col">Room</th><th scope="col">Type</th><th scope="col">Floor</th><th scope="col">Current status</th><th scope="col">Board lane</th></tr></thead>
                <tbody>{visibleHousekeepingRooms.map((room) => (
                  <tr key={room.id}>
                    <td><strong>{room.number}</strong></td>
                    <td>{room.type}</td>
                    <td>{room.floor ?? "—"}</td>
                    <td>{room.status.replaceAll("_", " ")}</td>
                    <td>{room.lane.replaceAll("_", " ")}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {kind === "housekeeping" && propertyId ? (
        <HousekeepingTaskConsole propertyId={propertyId} rooms={housekeepingRooms.map(({ id, number }) => ({ id, number }))} />
      ) : null}

      {nextCursor ? (
        <button className="ghop-operational-more" type="button" onClick={() => void loadWorkspaceData(nextCursor)} disabled={loading}>
          Load next page
        </button>
      ) : null}
    </section>
  );
}
