"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

type RoomOption = { id: string; number: string };
type TaskStatus =
  | "PENDING" | "ASSIGNED" | "IN_PROGRESS" | "BLOCKED"
  | "COMPLETED" | "INSPECTED" | "REWORK_REQUIRED" | "CANCELLED";
type Task = {
  id: string;
  roomId: string;
  taskType: string;
  status: TaskStatus;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  assignedToIdentityId: string | null;
  dueAt: string | null;
  createdAt: string;
  completedAt: string | null;
  inspectedAt: string | null;
  blockReason: string | null;
  reworkReason: string | null;
  version: number;
  room: { number: string; floor: number | null };
};
type Assignee = { identityId: string; label: string };
type RoomReadiness = { roomId: string; status: "CLEAN" | "DIRTY" | "IN_PROGRESS" | "INSPECTION" | "OUT_OF_SERVICE" };

function messageFor(code: string): string {
  const messages: Record<string, string> = {
    authentication_required: "Sign in before managing housekeeping tasks.",
    tenant_selection_required: "Select an organization before managing tasks.",
    access_denied: "Your current role does not permit this housekeeping operation.",
    service_unavailable: "The housekeeping service is temporarily unavailable.",
    housekeeping_task_conflict: "This task changed or the request key was already used. Refresh the task list before retrying.",
    housekeeping_task_not_found: "This task is no longer available in this property.",
  };
  return messages[code] ?? code.replaceAll("_", " ");
}

async function parseResponse(response: Response) {
  const payload = await response.json() as Record<string, unknown>;
  if (!response.ok) {
    const code = typeof payload.error === "string" ? payload.error : "service_unavailable";
    throw new Error(messageFor(code));
  }
  return payload;
}

export function HousekeepingTaskConsole({
  propertyId,
  rooms,
}: {
  propertyId: string;
  rooms: RoomOption[];
}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [roomReadiness, setRoomReadiness] = useState<RoomReadiness[]>([]);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [selectedAssignee, setSelectedAssignee] = useState("");
  const [manualAssignee, setManualAssignee] = useState("");
  const [roomId, setRoomId] = useState("");
  const [taskType, setTaskType] = useState("ROOM_TURNOVER");
  const [priority, setPriority] = useState<"LOW" | "NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyTask, setBusyTask] = useState("");
  const [error, setError] = useState("");
  const [assigneeError, setAssigneeError] = useState("");
  const activeLoadRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    if (!propertyId) return;
    activeLoadRef.current?.abort();
    const controller = new AbortController();
    activeLoadRef.current = controller;
    try {
      const response = await fetch(
        `/api/v1/properties/${encodeURIComponent(propertyId)}/housekeeping/tasks?limit=100`,
        { cache: "no-store", signal: controller.signal },
      );
      const payload = await parseResponse(response);
      setTasks(Array.isArray(payload.data) ? payload.data as Task[] : []);
      setRoomReadiness(Array.isArray(payload.roomReadiness) ? payload.roomReadiness as RoomReadiness[] : []);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setTasks([]);
        setRoomReadiness([]);
        setError(cause instanceof Error ? cause.message : "Unable to load tasks.");
      }
    }
    try {
      const response = await fetch(
        `/api/v1/properties/${encodeURIComponent(propertyId)}/housekeeping/assignees`,
        { cache: "no-store", signal: controller.signal },
      );
      const payload = await parseResponse(response);
      setAssignees(Array.isArray(payload.data) ? payload.data as Assignee[] : []);
      setAssigneeError("");
    } catch (cause) {
      if (!controller.signal.aborted) {
        setAssignees([]);
        setAssigneeError(cause instanceof Error ? cause.message : "Assignee list unavailable.");
      }
    } finally {
      if (activeLoadRef.current === controller) {
        activeLoadRef.current = null;
        setLoading(false);
      }
    }
  }, [propertyId]);

  useEffect(() => {
    // Defer the initial request so the effect only schedules external work;
    // state updates remain inside the asynchronous request callbacks.
    const handle = window.setTimeout(() => {
      void load();
    }, 0);
    return () => {
      window.clearTimeout(handle);
      activeLoadRef.current?.abort();
    };
  }, [load]);

  const readinessByRoom = new Map(roomReadiness.map((entry) => [entry.roomId, entry.status]));

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!roomId) {
      setError("Refresh the room board and select a room first.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/properties/${encodeURIComponent(propertyId)}/housekeeping/tasks`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({ roomId, taskType, priority }),
        },
      );
      await parseResponse(response);
      setTaskType("ROOM_TURNOVER");
      setPriority("NORMAL");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create task.");
      setLoading(false);
    }
  }

  async function transition(task: Task, nextStatus: TaskStatus) {
    const assigneeIdentityId = selectedAssignee || manualAssignee.trim();
    if (nextStatus === "ASSIGNED" && !assigneeIdentityId) {
      setError("Choose an active property member before assigning the task.");
      return;
    }
    if ((nextStatus === "BLOCKED" || nextStatus === "REWORK_REQUIRED") && !reason.trim()) {
      setError("Enter a reason before blocking the task or requesting rework.");
      return;
    }

    setBusyTask(task.id);
    setError("");
    try {
      const response = await fetch(
        `/api/v1/properties/${encodeURIComponent(propertyId)}/housekeeping/tasks/${encodeURIComponent(task.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": crypto.randomUUID(),
          },
          body: JSON.stringify({
            nextStatus,
            expectedVersion: task.version,
            ...(nextStatus === "ASSIGNED" ? { assignedToIdentityId: assigneeIdentityId } : {}),
            ...(["BLOCKED", "REWORK_REQUIRED"].includes(nextStatus) ? { reason: reason.trim() } : {}),
          }),
        },
      );
      await parseResponse(response);
      setReason("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update task.");
    } finally {
      setBusyTask("");
    }
  }

  function actionsFor(task: Task): Array<{ status: TaskStatus; label: string }> {
    switch (task.status) {
      case "PENDING":
        return [{ status: "ASSIGNED", label: "Assign" }, { status: "CANCELLED", label: "Cancel" }];
      case "ASSIGNED":
        return [{ status: "IN_PROGRESS", label: "Start" }, { status: "BLOCKED", label: "Block" }, { status: "CANCELLED", label: "Cancel" }];
      case "IN_PROGRESS":
        return [{ status: "COMPLETED", label: "Complete" }, { status: "BLOCKED", label: "Block" }];
      case "BLOCKED":
      case "REWORK_REQUIRED":
        return [{ status: "ASSIGNED", label: "Reassign" }];
      case "COMPLETED":
        return [{ status: "INSPECTED", label: "Pass inspection" }, { status: "REWORK_REQUIRED", label: "Request rework" }];
      default:
        return [];
    }
  }

  return (
    <section className="ghop-operational-results ghop-housekeeping-task-console">
      <div className="ghop-operational-results-heading">
        <div>
          <h3>Housekeeping task operations</h3>
          <p>Assignment, execution, blocking, independent inspection and rework are permission-checked on the server.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading || Boolean(busyTask)}>
          {loading ? "Refreshing…" : "Refresh tasks"}
        </button>
      </div>

      {error ? <div className="ghop-operational-error" role="alert">{error}</div> : null}

      <form className="ghop-operational-query" onSubmit={createTask}>
        <label>
          <span>Room</span>
          <select value={roomId} onChange={(event) => setRoomId(event.target.value)} required disabled={rooms.length === 0}>
            <option value="">Select a room</option>
            {rooms.map((room) => <option key={room.id} value={room.id}>{room.number}</option>)}
          </select>
        </label>
        <label>
          <span>Task type</span>
          <select value={taskType} onChange={(event) => setTaskType(event.target.value)}>
            <option value="ROOM_TURNOVER">Room turnover</option>
            <option value="DEEP_CLEAN">Deep clean</option>
            <option value="AMENITY_REPLENISHMENT">Amenity replenishment</option>
            <option value="INSPECTION">Room inspection</option>
            <option value="SPOT_CLEAN">Spot clean</option>
          </select>
        </label>
        <label>
          <span>Priority</span>
          <select value={priority} onChange={(event) => setPriority(event.target.value as typeof priority)}>
            <option value="LOW">Low</option>
            <option value="NORMAL">Normal</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
        </label>
        <button type="submit" disabled={loading || rooms.length === 0}>Create task</button>
      </form>

      <div className="ghop-housekeeping-assignment-controls">
        <label>
          <span>Assign to active property member</span>
          {assignees.length > 0 ? (
            <select value={selectedAssignee} onChange={(event) => setSelectedAssignee(event.target.value)}>
              <option value="">Select an assignee</option>
              {assignees.map((assignee) => <option key={assignee.identityId} value={assignee.identityId}>{assignee.label}</option>)}
            </select>
          ) : (
            <input value={manualAssignee} onChange={(event) => setManualAssignee(event.target.value)} placeholder="Identity ID (authorized supervisor)" />
          )}
        </label>
        <label>
          <span>Reason for blocking or rework</span>
          <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="Required only for block or rework" />
        </label>
        {assigneeError ? <p className="ghop-operational-help">{assigneeError}</p> : null}
      </div>

      <div className="ghop-operational-table-wrap">
        <table className="ghop-operational-table">
          <caption className="ghop-visually-hidden">Housekeeping tasks for the selected property</caption>
          <thead>
            <tr><th scope="col">Room</th><th scope="col">Room readiness</th><th scope="col">Task</th><th scope="col">Priority</th><th scope="col">Status</th><th scope="col">Assignee</th><th scope="col">Version</th><th scope="col">Actions</th></tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id}>
                <td><strong>{task.room.number}</strong></td>
                <td>{readinessByRoom.get(task.roomId)?.replaceAll("_", " ") ?? "—"}</td>
                <td>{task.taskType.replaceAll("_", " ")}</td>
                <td>{task.priority}</td>
                <td>{task.status.replaceAll("_", " ")}</td>
                <td>{task.assignedToIdentityId ? `Member ${task.assignedToIdentityId.slice(0, 8)}` : "Unassigned"}</td>
                <td>{task.version}</td>
                <td>
                  <div className="ghop-housekeeping-task-actions">
                    {actionsFor(task).map((action) => (
                      <button
                        key={action.status}
                        type="button"
                        onClick={() => void transition(task, action.status)}
                        disabled={loading || busyTask === task.id}
                      >
                        {busyTask === task.id ? "Saving…" : action.label}
                      </button>
                    ))}
                    {actionsFor(task).length === 0 ? <span>—</span> : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {tasks.length === 0 ? <div className="ghop-operational-empty">No housekeeping tasks are recorded for this property yet.</div> : null}
      </div>
    </section>
  );
}
