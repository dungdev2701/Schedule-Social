"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";

interface NextRun {
  time: string;
  isToday: boolean;
}

interface LogsSummary {
  totalRuns: number;
  success: number;
  failed: number;
  lastRun: string | null;
}

interface Schedule {
  id: string;
  userId: string;
  name: string;
  socialGroupIds: number[];
  timeSlots: string[];
  timezone: string;
  isActive: boolean;
  nextRun: NextRun | null;
  logsSummary: LogsSummary;
  createdAt: string;
  updatedAt: string;
}

interface LogEntry {
  id: string;
  scheduleId: string;
  scheduleName: string;
  socialGroupId: number;
  socialRequestId: string | null;
  requestName: string | null;
  status: "success" | "failed";
  errorMessage: string | null;
  timeSlot: string;
  triggeredAt: string;
}

interface SocialGroup {
  id: number;
  name: string | null;
  gmail: string | null;
}

// Presets
const TIME_PRESETS = [
  { label: "Every 1h", slots: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, "0")}:00`) },
  { label: "Every 2h", slots: ["00:00", "02:00", "04:00", "06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00", "22:00"] },
  { label: "Every 3h", slots: ["00:00", "03:00", "06:00", "09:00", "12:00", "15:00", "18:00", "21:00"] },
  { label: "Every 4h", slots: ["00:00", "04:00", "08:00", "12:00", "16:00", "20:00"] },
  { label: "Work hours", slots: ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"] },
  { label: "Night", slots: ["00:00", "01:00", "02:00", "03:00", "04:00", "05:00", "06:00"] },
];

export default function SchedulesPage() {
  const searchParams = useSearchParams();

  const [userId, setUserId] = useState("019d96a7-6f03-7161-90c0-e6a02f5d1374");
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Form state
  const [formName, setFormName] = useState("");
  const [formGroupIds, setFormGroupIds] = useState<number[]>([]);
  const [formTimeSlots, setFormTimeSlots] = useState<string[]>([]);
  const [formNewTime, setFormNewTime] = useState("03:00");
  const [formTimezone] = useState("Asia/Ho_Chi_Minh");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formSaving, setFormSaving] = useState(false);

  // Groups
  const [groups, setGroups] = useState<SocialGroup[]>([]);
  const [groupsLoaded, setGroupsLoaded] = useState(false);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupSearch, setGroupSearch] = useState("");

  // Logs
  const [viewingLogsId, setViewingLogsId] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Confirm delete
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadGroups = useCallback(async () => {
    if (!userId) return;
    setLoadingGroups(true);
    try {
      const res = await fetch(
        `http://localhost:5555/api/social-groups/user/${userId}?page=1&limit=1000`
      );
      const data = await res.json();
      if (data.success) {
        setGroups(data.data);
        setGroupsLoaded(true);
      }
    } catch {
      setError("Failed to load groups");
    } finally {
      setLoadingGroups(false);
    }
  }, [userId]);

  const loadSchedules = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`http://localhost:5555/api/schedules?userId=${userId}`);
      const data = await res.json();
      if (data.success) {
        setSchedules(data.data);
      }
    } catch {
      setError("Failed to load schedules");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      loadSchedules();
      loadGroups();
    }
  }, [userId, loadSchedules, loadGroups]);

  useEffect(() => {
    const groupIdsParam = searchParams.get("groupIds");
    if (groupIdsParam) {
      const ids = groupIdsParam.split(",").map(Number).filter(Boolean);
      setFormGroupIds(ids);
    }
  }, [searchParams]);

  // Auto clear messages
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  // Filtered groups
  const filteredGroups = groups.filter((g) => {
    if (!groupSearch) return true;
    const q = groupSearch.toLowerCase();
    return (
      String(g.id).includes(q) ||
      (g.name || "").toLowerCase().includes(q) ||
      (g.gmail || "").toLowerCase().includes(q)
    );
  });

  const addTimeSlot = () => {
    if (formNewTime && !formTimeSlots.includes(formNewTime)) {
      setFormTimeSlots([...formTimeSlots, formNewTime].sort());
    }
  };

  const removeTimeSlot = (slot: string) => {
    setFormTimeSlots(formTimeSlots.filter((s) => s !== slot));
  };

  const applyPreset = (slots: string[]) => {
    setFormTimeSlots([...slots]);
  };

  const toggleGroupSelect = (id: number) => {
    setFormGroupIds((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const selectAllGroups = () => {
    if (formGroupIds.length === filteredGroups.length) {
      setFormGroupIds([]);
    } else {
      setFormGroupIds(filteredGroups.map((g) => g.id));
    }
  };

  const saveSchedule = async () => {
    if (formGroupIds.length === 0 || formTimeSlots.length === 0) {
      setError("Please select groups and add time slots");
      return;
    }
    setFormSaving(true);
    setError("");

    try {
      const url = editingId
        ? `http://localhost:5555/api/schedules/${editingId}`
        : "http://localhost:5555/api/schedules";

      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          name: formName,
          socialGroupIds: formGroupIds,
          timeSlots: formTimeSlots,
          timezone: formTimezone,
        }),
      });
      const data = await res.json();

      if (data.success) {
        setSuccess(editingId ? "Schedule updated!" : "Schedule created!");
        resetForm();
        loadSchedules();
      } else {
        setError(data.message || "Failed to save");
      }
    } catch {
      setError("Cannot connect to server");
    } finally {
      setFormSaving(false);
    }
  };

  const resetForm = () => {
    setFormName("");
    setFormGroupIds([]);
    setFormTimeSlots([]);
    setEditingId(null);
  };

  const editSchedule = (schedule: Schedule) => {
    setEditingId(schedule.id);
    setFormName(schedule.name);
    setFormGroupIds([...schedule.socialGroupIds]);
    setFormTimeSlots([...schedule.timeSlots]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteSchedule = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:5555/api/schedules/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        loadSchedules();
        setSuccess("Schedule deleted!");
      }
    } catch {
      setError("Failed to delete");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleActive = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:5555/api/schedules/${id}/toggle`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (data.success) {
        loadSchedules();
      }
    } catch {
      setError("Failed to toggle");
    }
  };

  const duplicateSchedule = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:5555/api/schedules/${id}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        loadSchedules();
        setSuccess("Schedule duplicated!");
      }
    } catch {
      setError("Failed to duplicate");
    }
  };

  const viewLogs = async (scheduleId: string) => {
    if (viewingLogsId === scheduleId) {
      setViewingLogsId(null);
      return;
    }
    setViewingLogsId(scheduleId);
    setLogsLoading(true);
    try {
      const res = await fetch(`http://localhost:5555/api/schedules/${scheduleId}/logs?limit=50`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.data);
      }
    } catch {
      setError("Failed to load logs");
    } finally {
      setLogsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white p-8">
      <h1 className="text-2xl font-bold mb-6">Schedule Manager</h1>

      {/* User ID */}
      <div className="flex gap-3 mb-6 items-end">
        <div>
          <label className="text-sm text-gray-400 block mb-1">User ID</label>
          <input
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="px-4 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500 min-w-[350px]"
          />
        </div>
        <button
          onClick={() => { loadSchedules(); loadGroups(); }}
          disabled={loading}
          className="px-6 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 h-[42px]"
        >
          Load
        </button>
      </div>

      {error && <p className="text-red-400 mb-3">{error}</p>}
      {success && (
        <p className="text-green-400 mb-3 animate-pulse">{success}</p>
      )}

      {/* ===== Create/Edit Form ===== */}
      <div className="bg-gray-900 border border-gray-700 rounded p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">
          {editingId ? "Edit Schedule" : "Create New Schedule"}
        </h2>

        <div className="flex gap-4 mb-4 flex-wrap items-end">
          <div>
            <label className="text-sm text-gray-400 block mb-1">Schedule Name</label>
            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Morning batch"
              className="px-4 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500 w-[250px]"
            />
          </div>
          <div>
            <label className="text-sm text-gray-400 block mb-1">Timezone</label>
            <input
              type="text"
              value={formTimezone}
              readOnly
              className="px-4 py-2 rounded bg-gray-700 border border-gray-600 text-gray-400 w-[180px]"
            />
          </div>
        </div>

        {/* Time Slots */}
        <div className="mb-4">
          <label className="text-sm text-gray-400 block mb-2">Time Slots</label>

          {/* Presets */}
          <div className="flex flex-wrap gap-2 mb-3">
            {TIME_PRESETS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => applyPreset(preset.slots)}
                className="px-3 py-1 bg-gray-800 border border-gray-600 rounded text-xs hover:bg-gray-700 hover:border-gray-500"
              >
                {preset.label}
              </button>
            ))}
            {formTimeSlots.length > 0 && (
              <button
                onClick={() => setFormTimeSlots([])}
                className="px-3 py-1 bg-red-900/50 border border-red-700 rounded text-xs text-red-300 hover:bg-red-900"
              >
                Clear all
              </button>
            )}
          </div>

          {/* Manual add */}
          <div className="flex gap-2 items-center mb-3">
            <input
              type="time"
              value={formNewTime}
              onChange={(e) => setFormNewTime(e.target.value)}
              className="px-3 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500"
            />
            <button
              onClick={addTimeSlot}
              className="px-4 py-2 bg-green-600 rounded hover:bg-green-700 text-sm"
            >
              + Add
            </button>
          </div>

          {/* Timeline visual */}
          {formTimeSlots.length > 0 && (
            <div className="mb-3">
              <div className="relative h-10 bg-gray-800 rounded border border-gray-700">
                {/* Hour markers */}
                {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => (
                  <div
                    key={h}
                    className="absolute top-0 h-full border-l border-gray-700"
                    style={{ left: `${(h / 24) * 100}%` }}
                  >
                    <span className="absolute -top-5 -translate-x-1/2 text-[10px] text-gray-500">
                      {String(h).padStart(2, "0")}
                    </span>
                  </div>
                ))}
                {/* Time slot dots */}
                {formTimeSlots.map((slot) => {
                  const [h, m] = slot.split(":").map(Number);
                  const pct = ((h * 60 + m) / (24 * 60)) * 100;
                  return (
                    <div
                      key={slot}
                      className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-blue-500 rounded-full cursor-pointer hover:bg-blue-400 hover:scale-125 transition-transform"
                      style={{ left: `${pct}%` }}
                      title={slot}
                      onClick={() => removeTimeSlot(slot)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Slot chips */}
          <div className="flex flex-wrap gap-1.5">
            {formTimeSlots.map((slot) => (
              <span
                key={slot}
                className="px-2 py-0.5 bg-blue-900 border border-blue-700 rounded text-xs flex items-center gap-1.5"
              >
                {slot}
                <button
                  onClick={() => removeTimeSlot(slot)}
                  className="text-red-400 hover:text-red-300"
                >
                  x
                </button>
              </span>
            ))}
            {formTimeSlots.length === 0 && (
              <span className="text-gray-500 text-sm">No time slots - use presets or add manually</span>
            )}
            {formTimeSlots.length > 0 && (
              <span className="text-gray-500 text-xs self-center ml-2">
                {formTimeSlots.length} slot(s)
              </span>
            )}
          </div>
        </div>

        {/* Groups Selection */}
        <div className="mb-4">
          <div className="flex items-center gap-3 mb-2">
            <label className="text-sm text-gray-400">
              Social Groups ({formGroupIds.length} selected)
            </label>
            {!groupsLoaded && (
              <button
                onClick={loadGroups}
                disabled={loadingGroups}
                className="px-3 py-1 bg-gray-700 rounded text-xs hover:bg-gray-600"
              >
                {loadingGroups ? "Loading..." : "Load Groups"}
              </button>
            )}
            {groupsLoaded && (
              <button
                onClick={selectAllGroups}
                className="px-3 py-1 bg-gray-700 rounded text-xs hover:bg-gray-600"
              >
                {formGroupIds.length === filteredGroups.length ? "Deselect All" : "Select All"}
              </button>
            )}
          </div>

          {/* Search */}
          {groupsLoaded && (
            <>
              <input
                type="text"
                value={groupSearch}
                onChange={(e) => setGroupSearch(e.target.value)}
                placeholder="Search by ID, name, or gmail..."
                className="px-3 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500 text-sm w-full mb-2"
              />
              <div className="max-h-[200px] overflow-y-auto border border-gray-700 rounded p-2 space-y-1">
                {filteredGroups.map((g) => (
                  <label
                    key={g.id}
                    className={`flex items-center gap-2 px-2 py-1 rounded cursor-pointer hover:bg-gray-800 ${
                      formGroupIds.includes(g.id) ? "bg-gray-800" : ""
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={formGroupIds.includes(g.id)}
                      onChange={() => toggleGroupSelect(g.id)}
                      className="w-4 h-4"
                    />
                    <span className="text-sm font-mono">{g.id}</span>
                    <span className="text-sm text-gray-400">{g.name || "-"}</span>
                    {g.gmail && <span className="text-xs text-cyan-400">{g.gmail}</span>}
                  </label>
                ))}
                {filteredGroups.length === 0 && (
                  <p className="text-gray-500 text-sm p-2">No groups match</p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={saveSchedule}
            disabled={formSaving}
            className="px-6 py-2 bg-green-600 rounded hover:bg-green-700 disabled:opacity-50"
          >
            {formSaving ? "Saving..." : editingId ? "Update Schedule" : "Create Schedule"}
          </button>
          {editingId && (
            <button
              onClick={resetForm}
              className="px-6 py-2 bg-gray-700 rounded hover:bg-gray-600"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* ===== Schedules List ===== */}
      <h2 className="text-lg font-semibold mb-4">Schedules ({schedules.length})</h2>

      {schedules.length === 0 && !loading && (
        <p className="text-gray-400">No schedules found.</p>
      )}

      <div className="space-y-4">
        {schedules.map((s) => (
          <div
            key={s.id}
            className={`bg-gray-900 border rounded p-4 ${
              s.isActive ? "border-gray-700" : "border-gray-800 opacity-60"
            }`}
          >
            {/* Header */}
            <div className="flex justify-between items-start mb-3">
              <div>
                <div className="flex items-center gap-3">
                  <h3 className="font-semibold">{s.name}</h3>
                  {/* Badges */}
                  {s.logsSummary.totalRuns > 0 && (
                    <div className="flex gap-1.5">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-green-900 text-green-300">
                        {s.logsSummary.success} ok
                      </span>
                      {s.logsSummary.failed > 0 && (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-red-900 text-red-300">
                          {s.logsSummary.failed} fail
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <p className="text-xs text-gray-500 font-mono mt-0.5">{s.id}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleActive(s.id)}
                  className={`px-3 py-1 rounded text-xs ${
                    s.isActive
                      ? "bg-green-900 text-green-300 hover:bg-green-800"
                      : "bg-gray-700 text-gray-400 hover:bg-gray-600"
                  }`}
                >
                  {s.isActive ? "Active" : "Inactive"}
                </button>
                <button
                  onClick={() => editSchedule(s)}
                  className="px-3 py-1 bg-blue-700 rounded text-xs hover:bg-blue-600"
                >
                  Edit
                </button>
                <button
                  onClick={() => duplicateSchedule(s.id)}
                  className="px-3 py-1 bg-cyan-700 rounded text-xs hover:bg-cyan-600"
                >
                  Duplicate
                </button>
                <button
                  onClick={() => viewLogs(s.id)}
                  className="px-3 py-1 bg-purple-700 rounded text-xs hover:bg-purple-600"
                >
                  Logs
                </button>
                {deletingId === s.id ? (
                  <div className="flex gap-1">
                    <button
                      onClick={() => deleteSchedule(s.id)}
                      className="px-3 py-1 bg-red-600 rounded text-xs hover:bg-red-500"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setDeletingId(null)}
                      className="px-3 py-1 bg-gray-700 rounded text-xs hover:bg-gray-600"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setDeletingId(s.id)}
                    className="px-3 py-1 bg-red-700 rounded text-xs hover:bg-red-600"
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>

            {/* Info */}
            <div className="flex gap-4 text-sm mb-2 flex-wrap">
              <span className="text-gray-400">
                Groups: <span className="text-white">{s.socialGroupIds.length}</span>
              </span>
              <span className="text-gray-400">
                Slots: <span className="text-white">{s.timeSlots.length}</span>
              </span>
              {s.nextRun && (
                <span className="text-gray-400">
                  Next run:{" "}
                  <span className="text-yellow-300">
                    {s.nextRun.time} ({s.nextRun.isToday ? "today" : "tomorrow"})
                  </span>
                </span>
              )}
              {s.logsSummary.lastRun && (
                <span className="text-gray-400">
                  Last run:{" "}
                  <span className="text-gray-300">
                    {new Date(s.logsSummary.lastRun).toLocaleString()}
                  </span>
                </span>
              )}
            </div>

            {/* Timeline mini */}
            <div className="relative h-6 bg-gray-800 rounded mb-2">
              {[0, 6, 12, 18].map((h) => (
                <div
                  key={h}
                  className="absolute top-0 h-full border-l border-gray-700"
                  style={{ left: `${(h / 24) * 100}%` }}
                >
                  <span className="absolute -bottom-4 -translate-x-1/2 text-[9px] text-gray-600">
                    {String(h).padStart(2, "0")}
                  </span>
                </div>
              ))}
              {s.timeSlots.map((slot) => {
                const [h, m] = slot.split(":").map(Number);
                const pct = ((h * 60 + m) / (24 * 60)) * 100;
                return (
                  <div
                    key={slot}
                    className={`absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ${
                      s.isActive ? "bg-blue-500" : "bg-gray-600"
                    }`}
                    style={{ left: `${pct}%` }}
                    title={slot}
                  />
                );
              })}
            </div>

            {/* Logs */}
            {viewingLogsId === s.id && (
              <div className="mt-6 border-t border-gray-700 pt-4">
                <h4 className="text-sm font-semibold mb-2">Recent Logs</h4>
                {logsLoading && <p className="text-gray-400 text-sm">Loading...</p>}
                {!logsLoading && logs.length === 0 && (
                  <p className="text-gray-500 text-sm">No logs yet.</p>
                )}
                {!logsLoading && logs.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-gray-700">
                          <th className="text-left p-2">Time</th>
                          <th className="text-left p-2">Slot</th>
                          <th className="text-left p-2">Group ID</th>
                          <th className="text-left p-2">Request Name</th>
                          <th className="text-left p-2">Status</th>
                          <th className="text-left p-2">Error</th>
                        </tr>
                      </thead>
                      <tbody>
                        {logs.map((log) => (
                          <tr key={log.id} className="border-b border-gray-800">
                            <td className="p-2 text-xs">
                              {new Date(log.triggeredAt).toLocaleString()}
                            </td>
                            <td className="p-2">{log.timeSlot}</td>
                            <td className="p-2 font-mono text-xs">{log.socialGroupId}</td>
                            <td className="p-2">{log.requestName || "-"}</td>
                            <td className="p-2">
                              <span
                                className={`px-2 py-0.5 rounded text-xs ${
                                  log.status === "success"
                                    ? "bg-green-900 text-green-300"
                                    : "bg-red-900 text-red-300"
                                }`}
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="p-2 text-xs text-red-400">
                              {log.errorMessage || "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
