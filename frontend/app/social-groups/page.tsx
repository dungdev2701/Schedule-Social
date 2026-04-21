"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface SocialGroup {
  id: number;
  userId: string;
  id_tool: number | null;
  name: string | null;
  gmail: string | null;
  pass_mail: string | null;
  twoFA: string | null;
  recovery_mail: string | null;
  status: string | null;
  domains: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

type CreateStatus = "creating" | "success" | "error" | "no_template" | null;

interface CreateResult {
  status: CreateStatus;
  message: string;
}

export default function SocialGroupsPage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [groups, setGroups] = useState<SocialGroup[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Select & create request state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [createResults, setCreateResults] = useState<Record<number, CreateResult>>({});
  const [batchCreating, setBatchCreating] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const fetchGroups = async (page = 1) => {
    if (!userId) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `http://localhost:5555/api/social-groups/user/${userId}?page=${page}&limit=10`
      );
      const data = await res.json();

      if (data.success) {
        setGroups(data.data);
        setPagination(data.pagination);
      } else {
        setError("Failed to fetch data");
      }
    } catch {
      setError("Cannot connect to server");
    } finally {
      setLoading(false);
    }
  };

  // Tạo request cho 1 group
  const createRequest = async (groupId: number) => {
    setCreateResults((prev) => ({
      ...prev,
      [groupId]: { status: "creating", message: "" },
    }));

    try {
      const res = await fetch(
        `http://localhost:5555/api/social-requests/create-from-group/${groupId}`,
        { method: "POST" }
      );
      const data = await res.json();

      if (data.success) {
        setCreateResults((prev) => ({
          ...prev,
          [groupId]: { status: "success", message: data.data.name },
        }));
      } else {
        setCreateResults((prev) => ({
          ...prev,
          [groupId]: {
            status: data.message?.includes("No existing") ? "no_template" : "error",
            message: data.message,
          },
        }));
      }
    } catch {
      setCreateResults((prev) => ({
        ...prev,
        [groupId]: { status: "error", message: "Cannot connect to server" },
      }));
    }
  };

  // Tạo request hàng loạt
  const createBatch = async () => {
    if (selectedIds.size === 0) return;
    setBatchCreating(true);
    setSuccessMessage("");

    // Đặt trạng thái creating cho tất cả
    const creating: Record<number, CreateResult> = {};
    selectedIds.forEach((id) => (creating[id] = { status: "creating", message: "" }));
    setCreateResults((prev) => ({ ...prev, ...creating }));

    try {
      const res = await fetch("http://localhost:5555/api/social-requests/create-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ socialGroupIds: Array.from(selectedIds) }),
      });
      const data = await res.json();

      if (data.success) {
        const newResults: Record<number, CreateResult> = {};
        data.data.forEach((r: { socialGroupId: number; success: boolean; name?: string; message?: string }) => {
          newResults[r.socialGroupId] = {
            status: r.success ? "success" : "no_template",
            message: r.success ? r.name! : r.message || "Failed",
          };
        });
        setCreateResults((prev) => ({ ...prev, ...newResults }));
        setSuccessMessage(
          `Created ${data.summary.success} requests (${data.summary.fail} failed)`
        );
      }
    } catch {
      setError("Failed to create batch requests");
    } finally {
      setBatchCreating(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === groups.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(groups.map((g) => g.id)));
    }
  };

  const getCreateBadge = (groupId: number) => {
    const result = createResults[groupId];
    if (!result) return null;

    switch (result.status) {
      case "creating":
        return <span className="px-2 py-1 rounded text-xs bg-blue-900 text-blue-300 animate-pulse">Creating...</span>;
      case "success":
        return <span className="px-2 py-1 rounded text-xs bg-green-900 text-green-300">{result.message}</span>;
      case "no_template":
        return <span className="px-2 py-1 rounded text-xs bg-yellow-900 text-yellow-300">No template</span>;
      case "error":
        return <span className="px-2 py-1 rounded text-xs bg-red-900 text-red-300">Error</span>;
      default:
        return null;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-950 text-white">
      {/* Header */}
      <div className="p-8 pb-4">
        <h1 className="text-2xl font-bold mb-6">Social Groups</h1>

        <div className="flex gap-3 mb-4">
          <input
            type="text"
            placeholder="Enter User ID"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchGroups()}
            className="px-4 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={() => fetchGroups()}
            disabled={loading}
            className="px-6 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Search"}
          </button>
        </div>

        {error && <p className="text-red-400 mb-2">{error}</p>}
        {successMessage && <p className="text-green-400 mb-2">{successMessage}</p>}

        {pagination && (
          <p className="text-gray-400">
            Total: {pagination.total} results (Page {pagination.page}/{pagination.totalPages})
          </p>
        )}
      </div>

      {/* Toolbar */}
      {groups.length > 0 && (
        <div className="flex gap-3 px-8 pb-3 items-center">
          <button
            onClick={selectAll}
            className="px-4 py-2 bg-gray-800 rounded hover:bg-gray-700 text-sm"
          >
            {selectedIds.size === groups.length ? "Deselect All" : "Select All"}
          </button>
          <button
            onClick={createBatch}
            disabled={selectedIds.size === 0 || batchCreating}
            className="px-4 py-2 bg-green-600 rounded hover:bg-green-700 disabled:opacity-30 text-sm"
          >
            {batchCreating
              ? "Creating..."
              : `+ Create Request (${selectedIds.size} selected)`}
          </button>
          <button
            onClick={() => {
              const ids = Array.from(selectedIds).join(",");
              router.push(`/schedules?groupIds=${ids}`);
            }}
            disabled={selectedIds.size === 0}
            className="px-4 py-2 bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-30 text-sm"
          >
            Schedule ({selectedIds.size} selected)
          </button>
        </div>
      )}

      {/* Table */}
      {groups.length > 0 && (
        <div className="flex-1 overflow-x-auto px-8">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left p-3 w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === groups.length && groups.length > 0}
                    onChange={selectAll}
                    className="w-4 h-4"
                  />
                </th>
                <th className="text-left p-3">ID</th>
                <th className="text-left p-3">Name</th>
                <th className="text-left p-3">Gmail</th>
                <th className="text-left p-3">Recovery Mail</th>
                <th className="text-left p-3">Status</th>
                <th className="text-left p-3">Domains</th>
                <th className="text-left p-3">Created At</th>
                <th className="text-left p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => (
                <tr
                  key={group.id}
                  className={`border-b border-gray-800 hover:bg-gray-900 ${
                    selectedIds.has(group.id) ? "bg-gray-900/50" : ""
                  }`}
                >
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(group.id)}
                      onChange={() => toggleSelect(group.id)}
                      className="w-4 h-4"
                    />
                  </td>
                  <td className="p-3 font-mono text-xs">{group.id}</td>
                  <td className="p-3">{group.name || "-"}</td>
                  <td className="p-3">{group.gmail || "-"}</td>
                  <td className="p-3">{group.recovery_mail || "-"}</td>
                  <td className="p-3">{group.status || "-"}</td>
                  <td className="p-3">{group.domains || "-"}</td>
                  <td className="p-3">
                    {new Date(group.createdAt).toLocaleDateString()}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => createRequest(group.id)}
                        disabled={createResults[group.id]?.status === "creating"}
                        className="px-3 py-1 bg-green-600 rounded hover:bg-green-700 disabled:opacity-50 text-xs whitespace-nowrap"
                      >
                        {createResults[group.id]?.status === "creating"
                          ? "Creating..."
                          : "+ Request"}
                      </button>
                      {getCreateBadge(group.id)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && groups.length === 0 && userId && (
        <p className="text-gray-400 px-8">No groups found for this user.</p>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 py-4 bg-gray-900 border-t border-gray-700">
          <button
            onClick={() => fetchGroups(pagination.page - 1)}
            disabled={pagination.page <= 1 || loading}
            className="px-4 py-2 bg-gray-800 rounded hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Previous
          </button>

          {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map(
            (pageNum) => (
              <button
                key={pageNum}
                onClick={() => fetchGroups(pageNum)}
                disabled={loading}
                className={`px-3 py-2 rounded ${
                  pageNum === pagination.page
                    ? "bg-blue-600"
                    : "bg-gray-800 hover:bg-gray-700"
                }`}
              >
                {pageNum}
              </button>
            )
          )}

          <button
            onClick={() => fetchGroups(pagination.page + 1)}
            disabled={pagination.page >= pagination.totalPages || loading}
            className="px-4 py-2 bg-gray-800 rounded hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
