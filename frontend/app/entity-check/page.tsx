"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";

interface MissingSiteDetail {
  site: string;
  hasLink: boolean;
  linkId: string | null;
  currentStatus: string | null;
}

interface MissingResult {
  requestId: string;
  requestEmail: string | null;
  requestStatus: string;
  expectedCount: number;
  totalLinks: number;
  okCount: number;
  missingSites: string[];
  missingSitesDetail: MissingSiteDetail[];
  okSites: string[];
}

interface Summary {
  totalRequests: number;
  filteredRequests: number;
  totalMissingSites: number;
}

type EmailStatus = "alive" | "dead" | "no_credentials" | "checking" | null;

export default function EntityCheckPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [userId, setUserId] = useState(searchParams.get("userId") || "019d96a7-6f03-7161-90c0-e6a02f5d1374");
  const [idTool, setIdTool] = useState(searchParams.get("id_tool") || "Social");
  const [maxOk, setMaxOk] = useState(searchParams.get("max_ok") || "35");
  const [autoCheck, setAutoCheck] = useState(false);
  const [results, setResults] = useState<MissingResult[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [emailStatuses, setEmailStatuses] = useState<Record<string, EmailStatus>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [checkingEmails, setCheckingEmails] = useState(false);

  // Fix missing sites state
  const [fixingRequest, setFixingRequest] = useState<string | null>(null);
  const [fixEmail, setFixEmail] = useState("");
  const [fixIdTool, setFixIdTool] = useState("Social");
  const [fixStatus, setFixStatus] = useState("new");
  const [selectedSites, setSelectedSites] = useState<Set<string>>(new Set());
  const [fixLoading, setFixLoading] = useState(false);
  const [fixResult, setFixResult] = useState<Record<string, string>>({});
  const [expandedRequests, setExpandedRequests] = useState<Set<string>>(new Set());
  const [fixCounts, setFixCounts] = useState<Record<string, number>>({});

  const updateURL = useCallback((uid: string, tool: string, max: string) => {
    const params = new URLSearchParams();
    if (uid) params.set("userId", uid);
    if (tool) params.set("id_tool", tool);
    if (max) params.set("max_ok", max);
    router.replace(`?${params.toString()}`);
  }, [router]);

  // Auto fetch khi reload có params trên URL
  const [initialized, setInitialized] = useState(false);
  useEffect(() => {
    if (!initialized && searchParams.get("userId")) {
      setInitialized(true);
      checkMissing();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkMissing = async () => {
    if (!userId) return;
    setLoading(true);
    setError("");
    setEmailStatuses({});
    setSelectedIds(new Set());
    setFixingRequest(null);
    setFixResult({});

    // Lưu params vào URL
    updateURL(userId, idTool, maxOk);

    try {
      const res = await fetch(
        `http://localhost:5555/api/entity-check/user/${userId}?id_tool=${encodeURIComponent(idTool)}&max_ok=${maxOk}`
      );
      const data = await res.json();

      if (data.success) {
        setResults(data.data);
        setSummary(data.summary);

        if (autoCheck && data.data.length > 0) {
          const ids = data.data.map((r: MissingResult) => r.requestId);
          checkEmailsBatch(ids);
        }
      } else {
        setError("Failed to fetch data");
      }
    } catch {
      setError("Cannot connect to server");
    } finally {
      setLoading(false);
    }
  };

  const checkSingleEmail = async (requestId: string) => {
    setEmailStatuses((prev) => ({ ...prev, [requestId]: "checking" }));
    try {
      const res = await fetch(`http://localhost:5555/api/email-check/request/${requestId}`);
      const data = await res.json();
      if (data.success) {
        setEmailStatuses((prev) => ({ ...prev, [requestId]: data.data.status }));
      }
    } catch {
      setEmailStatuses((prev) => ({ ...prev, [requestId]: "dead" }));
    }
  };

  const checkEmailsBatch = async (ids: string[]) => {
    setCheckingEmails(true);
    const checkingState: Record<string, EmailStatus> = {};
    ids.forEach((id) => (checkingState[id] = "checking"));
    setEmailStatuses((prev) => ({ ...prev, ...checkingState }));

    try {
      const res = await fetch("http://localhost:5555/api/email-check/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestIds: ids }),
      });
      const data = await res.json();
      if (data.success) {
        const newStatuses: Record<string, EmailStatus> = {};
        data.data.forEach((r: { requestId: string; status: EmailStatus }) => {
          newStatuses[r.requestId] = r.status;
        });
        setEmailStatuses((prev) => ({ ...prev, ...newStatuses }));
      }
    } catch {
      const errorState: Record<string, EmailStatus> = {};
      ids.forEach((id) => (errorState[id] = "dead"));
      setEmailStatuses((prev) => ({ ...prev, ...errorState }));
    } finally {
      setCheckingEmails(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === results.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(results.map((r) => r.requestId)));
    }
  };

  const checkSelected = () => {
    if (selectedIds.size === 0) return;
    checkEmailsBatch(Array.from(selectedIds));
  };

  // Fix missing sites
  const openFixPanel = (requestId: string) => {
    if (fixingRequest === requestId) {
      setFixingRequest(null);
      setSelectedSites(new Set());
      return;
    }
    setFixingRequest(requestId);
    setSelectedSites(new Set());
    setFixResult({});
  };

  const toggleSiteSelect = (site: string) => {
    setSelectedSites((prev) => {
      const next = new Set(prev);
      if (next.has(site)) next.delete(site);
      else next.add(site);
      return next;
    });
  };

  const selectAllSites = (sites: string[]) => {
    if (selectedSites.size === sites.length) {
      setSelectedSites(new Set());
    } else {
      setSelectedSites(new Set(sites));
    }
  };

  const fixSites = async (requestId: string) => {
    if (selectedSites.size === 0) return;
    setFixLoading(true);

    try {
      const res = await fetch(`http://localhost:5555/api/entity-check/fix/${requestId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sites: Array.from(selectedSites),
          id_tool: fixIdTool,
          email: fixEmail,
          status: fixStatus,
        }),
      });
      const data = await res.json();

      if (data.success) {
        const resultMap: Record<string, string> = {};
        [...data.data.created, ...data.data.updated].forEach(
          (r: { site: string; action: string }) => {
            resultMap[r.site] = r.action;
          }
        );
        setFixResult(resultMap);

        // Cập nhật fix count
        const fixedCount = data.data.created.length + data.data.updated.length;
        setFixCounts((prev) => ({
          ...prev,
          [requestId]: (prev[requestId] || 0) + fixedCount,
        }));

        // Refresh data
        setTimeout(() => checkMissing(), 1000);
      }
    } catch {
      setError("Failed to fix missing sites");
    } finally {
      setFixLoading(false);
    }
  };

  const getStatusBadge = (status: EmailStatus) => {
    switch (status) {
      case "alive":
        return <span className="px-2 py-1 rounded text-xs bg-green-900 text-green-300">Alive</span>;
      case "dead":
        return <span className="px-2 py-1 rounded text-xs bg-red-900 text-red-300">Dead</span>;
      case "no_credentials":
        return <span className="px-2 py-1 rounded text-xs bg-gray-700 text-gray-300">No Credentials</span>;
      case "checking":
        return <span className="px-2 py-1 rounded text-xs bg-blue-900 text-blue-300 animate-pulse">Checking...</span>;
      default:
        return null;
    }
  };

  const aliveCount = Object.values(emailStatuses).filter((s) => s === "alive").length;
  const deadCount = Object.values(emailStatuses).filter((s) => s === "dead").length;

  return (
    <div className="min-h-screen bg-gray-950 text-white p-8">
      <h1 className="text-2xl font-bold mb-6">Entity Link Checker</h1>

      <div className="flex gap-3 mb-6 flex-wrap items-end">
        <div>
          <label className="text-sm text-gray-400 block mb-1">User ID</label>
          <input
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && checkMissing()}
            className="px-4 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500 min-w-[350px]"
          />
        </div>
        <div>
          <label className="text-sm text-gray-400 block mb-1">id_tool</label>
          <input
            type="text"
            value={idTool}
            onChange={(e) => setIdTool(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && checkMissing()}
            className="px-4 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500 w-[120px]"
          />
        </div>
        <div>
          <label className="text-sm text-gray-400 block mb-1">OK links &lt;</label>
          <input
            type="number"
            value={maxOk}
            onChange={(e) => setMaxOk(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && checkMissing()}
            className="px-4 py-2 rounded bg-gray-800 border border-gray-700 focus:outline-none focus:border-blue-500 w-[80px]"
          />
        </div>
        <div className="flex items-center gap-2 h-[42px]">
          <input
            type="checkbox"
            id="autoCheck"
            checked={autoCheck}
            onChange={(e) => setAutoCheck(e.target.checked)}
            className="w-4 h-4"
          />
          <label htmlFor="autoCheck" className="text-sm text-gray-400">Auto check email</label>
        </div>
        <button
          onClick={checkMissing}
          disabled={loading}
          className="px-6 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 h-[42px]"
        >
          {loading ? "Checking..." : "Check"}
        </button>
      </div>

      {error && <p className="text-red-400 mb-4">{error}</p>}

      {summary && (
        <div className="flex gap-4 mb-6 flex-wrap">
          <div className="bg-gray-800 rounded p-4">
            <p className="text-gray-400 text-sm">Total Requests</p>
            <p className="text-2xl font-bold">{summary.totalRequests}</p>
          </div>
          <div className="bg-gray-800 rounded p-4">
            <p className="text-gray-400 text-sm">Filtered (OK &lt; {maxOk})</p>
            <p className="text-2xl font-bold text-yellow-400">{summary.filteredRequests}</p>
          </div>
          <div className="bg-gray-800 rounded p-4">
            <p className="text-gray-400 text-sm">Total Missing Sites</p>
            <p className="text-2xl font-bold text-red-400">{summary.totalMissingSites}</p>
          </div>
          {Object.keys(emailStatuses).length > 0 && (
            <>
              <div className="bg-gray-800 rounded p-4">
                <p className="text-gray-400 text-sm">Email Alive</p>
                <p className="text-2xl font-bold text-green-400">{aliveCount}</p>
              </div>
              <div className="bg-gray-800 rounded p-4">
                <p className="text-gray-400 text-sm">Email Dead</p>
                <p className="text-2xl font-bold text-red-400">{deadCount}</p>
              </div>
            </>
          )}
        </div>
      )}

      {summary && results.length === 0 && (
        <p className="text-green-400 text-lg">All requests have {maxOk}+ OK links!</p>
      )}

      {results.length > 0 && (
        <>
          <div className="flex gap-3 mb-4 items-center">
            <button
              onClick={selectAll}
              className="px-4 py-2 bg-gray-800 rounded hover:bg-gray-700 text-sm"
            >
              {selectedIds.size === results.length ? "Deselect All" : "Select All"}
            </button>
            <button
              onClick={checkSelected}
              disabled={selectedIds.size === 0 || checkingEmails}
              className="px-4 py-2 bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-30 text-sm"
            >
              {checkingEmails
                ? `Checking emails (${Object.values(emailStatuses).filter((s) => s === "checking").length} remaining)...`
                : `Check Email (${selectedIds.size} selected)`}
            </button>
          </div>

          <div className="space-y-4">
            {results.map((r) => (
              <div
                key={r.requestId}
                className={`bg-gray-900 border rounded p-4 ${
                  selectedIds.has(r.requestId) ? "border-blue-500" : "border-gray-700"
                }`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(r.requestId)}
                      onChange={() => toggleSelect(r.requestId)}
                      className="w-4 h-4"
                    />
                    <div>
                      <p className="text-sm text-gray-400">Request ID</p>
                      <p className="font-mono text-sm">{r.requestId}</p>
                      {r.requestEmail && (
                        <p className="text-xs text-cyan-400 mt-1">{r.requestEmail}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {fixCounts[r.requestId] && (
                      <span className="px-2 py-1 rounded text-xs bg-orange-900 text-orange-300">
                        Fixed: {fixCounts[r.requestId]}
                      </span>
                    )}
                    {getStatusBadge(emailStatuses[r.requestId])}
                    <span
                      className={`px-2 py-1 rounded text-xs ${
                        r.requestStatus === "completed"
                          ? "bg-green-900 text-green-300"
                          : "bg-yellow-900 text-yellow-300"
                      }`}
                    >
                      {r.requestStatus}
                    </span>
                    <button
                      onClick={() => checkSingleEmail(r.requestId)}
                      disabled={emailStatuses[r.requestId] === "checking"}
                      className="px-3 py-1 bg-purple-700 rounded text-xs hover:bg-purple-600 disabled:opacity-30"
                    >
                      Check Email
                    </button>
                  </div>
                </div>

                <div className="flex gap-4 mb-3 text-sm">
                  <span className="text-gray-400">
                    Expected: <span className="text-white">{r.expectedCount}</span>
                  </span>
                  <span className="text-gray-400">
                    Total Links: <span className="text-white">{r.totalLinks}</span>
                  </span>
                  <span className="text-green-400">
                    OK: <span className="font-bold">{r.okCount}</span>
                  </span>
                  <span
                    className="text-red-400 cursor-pointer hover:underline"
                    onClick={() => {
                      setExpandedRequests((prev) => {
                        const next = new Set(prev);
                        if (next.has(r.requestId)) next.delete(r.requestId);
                        else next.add(r.requestId);
                        return next;
                      });
                    }}
                  >
                    Missing: <span className="font-bold">{r.missingSites.length}</span>
                    <span className="text-xs ml-1">
                      {expandedRequests.has(r.requestId) ? "▲" : "▼"}
                    </span>
                  </span>
                </div>

                {expandedRequests.has(r.requestId) && r.missingSitesDetail && r.missingSitesDetail.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-red-400">Missing sites:</p>
                      <button
                        onClick={() => openFixPanel(r.requestId)}
                        className={`px-3 py-1 rounded text-xs ${
                          fixingRequest === r.requestId
                            ? "bg-orange-700 hover:bg-orange-600"
                            : "bg-orange-600 hover:bg-orange-500"
                        }`}
                      >
                        {fixingRequest === r.requestId ? "Close Fix Panel" : "Fix Missing Sites"}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-3">
                      {r.missingSitesDetail.map((detail) => (
                        <span
                          key={detail.site}
                          className={`px-2 py-1 rounded text-sm border ${
                            fixResult[detail.site]
                              ? "bg-green-900/50 border-green-700 text-green-300"
                              : detail.hasLink
                              ? "bg-yellow-900/50 border-yellow-700 text-yellow-300"
                              : "bg-red-900/50 border-red-700 text-red-300"
                          }`}
                          title={
                            detail.hasLink
                              ? `Exists (status: ${detail.currentStatus})`
                              : "Not exists"
                          }
                        >
                          {detail.site}
                          {detail.hasLink && (
                            <span className="ml-1 text-xs opacity-70">({detail.currentStatus})</span>
                          )}
                          {fixResult[detail.site] && (
                            <span className="ml-1 text-xs text-green-400">
                              ({fixResult[detail.site]})
                            </span>
                          )}
                        </span>
                      ))}
                    </div>

                    {/* Fix Panel */}
                    {fixingRequest === r.requestId && (
                      <div className="bg-gray-800 border border-gray-600 rounded p-4 mt-3">
                        <p className="text-sm font-semibold mb-3">Fix Missing Sites</p>

                        {/* Select sites */}
                        <div className="mb-3">
                          <div className="flex items-center gap-2 mb-2">
                            <button
                              onClick={() => selectAllSites(r.missingSites)}
                              className="px-3 py-1 bg-gray-700 rounded text-xs hover:bg-gray-600"
                            >
                              {selectedSites.size === r.missingSites.length
                                ? "Deselect All Sites"
                                : "Select All Sites"}
                            </button>
                            <span className="text-xs text-gray-400">
                              {selectedSites.size} site(s) selected
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {r.missingSitesDetail.map((detail) => (
                              <label
                                key={detail.site}
                                className={`flex items-center gap-1 px-2 py-1 rounded text-sm cursor-pointer border ${
                                  selectedSites.has(detail.site)
                                    ? "bg-blue-900/50 border-blue-500"
                                    : "bg-gray-700 border-gray-600"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedSites.has(detail.site)}
                                  onChange={() => toggleSiteSelect(detail.site)}
                                  className="w-3 h-3"
                                />
                                {detail.site}
                                {detail.hasLink && (
                                  <span className="text-xs text-yellow-400">(update)</span>
                                )}
                                {!detail.hasLink && (
                                  <span className="text-xs text-red-400">(create)</span>
                                )}
                              </label>
                            ))}
                          </div>
                        </div>

                        {/* Input fields */}
                        <div className="flex gap-3 mb-3 flex-wrap items-end">
                          <div>
                            <label className="text-xs text-gray-400 block mb-1">Email</label>
                            <input
                              type="text"
                              value={fixEmail}
                              onChange={(e) => setFixEmail(e.target.value)}
                              placeholder="email@example.com"
                              className="px-3 py-1.5 rounded bg-gray-700 border border-gray-600 focus:outline-none focus:border-blue-500 text-sm w-[250px]"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-400 block mb-1">id_tool</label>
                            <input
                              type="text"
                              value={fixIdTool}
                              onChange={(e) => setFixIdTool(e.target.value)}
                              className="px-3 py-1.5 rounded bg-gray-700 border border-gray-600 focus:outline-none focus:border-blue-500 text-sm w-[120px]"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-400 block mb-1">Status</label>
                            <select
                              value={fixStatus}
                              onChange={(e) => setFixStatus(e.target.value)}
                              className="px-3 py-1.5 rounded bg-gray-700 border border-gray-600 focus:outline-none focus:border-blue-500 text-sm"
                            >
                              <option value="new">new</option>
                              <option value="pending">pending</option>
                              <option value="processing">processing</option>
                              <option value="finish">finish</option>
                              <option value="fail profiling">fail profiling</option>
                              <option value="fail connecting">fail connecting</option>
                            </select>
                          </div>
                          <button
                            onClick={() => fixSites(r.requestId)}
                            disabled={selectedSites.size === 0 || fixLoading}
                            className="px-4 py-1.5 bg-orange-600 rounded hover:bg-orange-500 disabled:opacity-30 text-sm"
                          >
                            {fixLoading ? "Fixing..." : `Apply (${selectedSites.size} sites)`}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
