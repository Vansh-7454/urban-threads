"use client";

import { useCallback, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, FileText, Loader2, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ApiResponse } from "@/types";
import { AUDIT_ACTIONS, type AuditAction, type SerializedAuditLog } from "@/types/saas";

interface AuditLogsClientProps {
  mode: "store" | "platform";
  initialLogs: SerializedAuditLog[];
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stores?: Array<{ id: string; name: string }>;
}

export function AuditLogsClient({
  mode,
  initialLogs,
  initialPagination,
  stores = [],
}: AuditLogsClientProps) {
  const [logs, setLogs] = useState<SerializedAuditLog[]>(initialLogs);
  const [pagination, setPagination] = useState(initialPagination);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<AuditAction | "">("");
  const [storeId, setStoreId] = useState("");
  const [loading, setLoading] = useState(false);

  const apiBase =
    mode === "platform" ? "/api/platform/audit-logs" : "/api/admin/audit-logs";

  const fetchLogs = useCallback(
    async (page: number, q: string, act: string, sId: string) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(page));
        qs.set("limit", "25");
        if (q.trim()) qs.set("search", q.trim());
        if (act) qs.set("action", act);
        if (mode === "platform" && sId) qs.set("storeId", sId);

        const res = await fetch(`${apiBase}?${qs.toString()}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const json = (await res.json()) as ApiResponse<{
          logs: SerializedAuditLog[];
          pagination: typeof initialPagination;
        }>;
        if (res.ok && json.success) {
          setLogs(json.data.logs);
          setPagination(json.data.pagination);
        }
      } finally {
        setLoading(false);
      }
    },
    [apiBase, mode],
  );

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void fetchLogs(1, search, action, storeId);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
          {mode === "platform" ? "Platform Activity Trail" : "Store Audit Trail"}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
          {mode === "platform"
            ? "Cross-Store Audit Logs"
            : "Store Activity & Audit Logs"}
        </h1>
        <p className="mt-1 text-sm text-charcoal/70">
          Tamper-evident ledger of product updates, order changes, stock adjustments, and settings updates. Credentials and tokens are automatically redacted.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-center gap-3 rounded-3xl border border-blush/60 bg-ivory p-4 shadow-2xs"
      >
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor email, summary, order or product ID..."
            className="w-full rounded-xl border border-blush/75 bg-white py-2 pr-3 pl-9 text-sm text-charcoal focus:border-plum focus:outline-none"
          />
        </div>

        <select
          value={action}
          aria-label="Filter by audit action"
          onChange={(e) => {
            const next = e.target.value as AuditAction | "";
            setAction(next);
            void fetchLogs(1, search, next, storeId);
          }}
          className="rounded-xl border border-blush/75 bg-white px-3 py-2 text-sm text-charcoal focus:border-plum focus:outline-none"
        >
          <option value="">All Actions</option>
          {AUDIT_ACTIONS.map((act) => (
            <option key={act} value={act}>
              {act.replace(/_/g, " ")}
            </option>
          ))}
        </select>

        {mode === "platform" && stores.length > 0 ? (
          <select
            value={storeId}
            aria-label="Filter by store"
            onChange={(e) => {
              const next = e.target.value;
              setStoreId(next);
              void fetchLogs(1, search, action, next);
            }}
            className="rounded-xl border border-blush/75 bg-white px-3 py-2 text-sm text-charcoal focus:border-plum focus:outline-none"
          >
            <option value="">All Stores</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        ) : null}

        <Button type="submit" size="sm" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Filter"}
        </Button>

        <button
          type="button"
          onClick={() => {
            setSearch("");
            setAction("");
            setStoreId("");
            void fetchLogs(1, "", "", "");
          }}
          className="inline-flex items-center gap-1 rounded-full border border-blush/75 px-3 py-2 text-xs font-medium text-charcoal/70 hover:border-plum hover:text-aubergine cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </form>

      {logs.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No audit activity recorded yet"
          description="Operational changes performed in this workspace will appear here with actor, timestamp, and sanitized metadata."
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-blush/60 bg-ivory shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-blush/50 bg-peach/45 text-[11px] font-semibold tracking-[0.12em] text-aubergine uppercase">
                <tr>
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-5 py-3.5">Actor</th>
                  <th className="px-5 py-3.5">Action</th>
                  {mode === "platform" ? <th className="px-5 py-3.5">Store</th> : null}
                  <th className="px-5 py-3.5">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-peach/20">
                    <td className="px-5 py-3.5 text-xs whitespace-nowrap text-charcoal/70">
                      {new Date(log.createdAt).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs font-semibold text-aubergine">
                        {log.actorName}
                      </p>
                      <p className="text-[11px] text-charcoal/65">
                        {log.actorEmail} · {log.actorRole}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-full border border-blush/70 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-plum">
                        {log.action}
                      </span>
                    </td>
                    {mode === "platform" ? (
                      <td className="px-5 py-3.5 text-xs font-medium text-charcoal/80">
                        {log.storeName ?? "Platform"}
                      </td>
                    ) : null}
                    <td className="px-5 py-3.5 text-xs text-charcoal/85">
                      <p className="font-medium">{log.summary}</p>
                      {log.resourceId ? (
                        <p className="mt-0.5 font-mono text-[11px] text-charcoal/55">
                          {log.resourceType}: {log.resourceId}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-blush/45 bg-peach/30 px-5 py-3 text-xs">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() =>
                    void fetchLogs(pagination.page - 1, search, action, storeId)
                  }
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() =>
                    void fetchLogs(pagination.page + 1, search, action, storeId)
                  }
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
