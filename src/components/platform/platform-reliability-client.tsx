"use client";

import { useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ApiResponse } from "@/types";
import type { SerializedEmailLog } from "@/types/notification";
import type { SerializedPlatformError } from "@/types/saas";

interface PlatformReliabilityReportData {
  health: {
    app: string;
    status: "ok" | "degraded";
    timestamp: string;
    databaseName: string;
    database: {
      configured: boolean;
      connected: boolean;
      latencyMs: number | null;
    };
    integrations: {
      emailConfigured: boolean;
      shiprocketConfigured: boolean;
    };
  };
  counters: {
    openErrors: number;
    retriedErrors: number;
    resolvedErrors: number;
    failedEmails: number;
    skippedEmails: number;
    sentEmails: number;
  };
  recentErrors: SerializedPlatformError[];
  failedEmailLogs: SerializedEmailLog[];
}

export function PlatformReliabilityClient({
  initialReport,
}: {
  initialReport: PlatformReliabilityReportData;
}) {
  const [report, setReport] = useState(initialReport);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  async function refreshReport() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/platform/reliability", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const json = (await res.json()) as ApiResponse<PlatformReliabilityReportData>;
      if (res.ok && json.success) {
        setReport(json.data);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function triggerRetry(
    kind: "platform_error" | "email_log",
    id: string,
    markResolvedOnly = false,
  ) {
    setBusyId(id);
    setBanner(null);
    try {
      const res = await fetch("/api/platform/reliability/retry", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id, markResolvedOnly }),
      });
      const json = (await res.json()) as ApiResponse<{
        ok: boolean;
        status: string;
        message: string;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success ? json.error.message : "Retry failed.",
        });
        return;
      }
      setBanner({
        tone: "success",
        text: json.data.message,
      });
      await refreshReport();
    } catch {
      setBanner({ tone: "error", text: "Network error triggering retry." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
            Platform Observability &amp; Recovery
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
            Health, Errors &amp; Safe Retries
          </h1>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={refreshing}
          onClick={() => void refreshReport()}
        >
          {refreshing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          <span>Run Live Check</span>
        </Button>
      </div>

      {banner ? (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm ${
            banner.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {banner.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      ) : null}

      {/* Health Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-blush/60 bg-ivory p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal/70">
            <span>MongoDB Health</span>
            <Database className="h-4 w-4 text-plum" />
          </div>
          <p className="mt-2 font-serif text-2xl font-semibold text-aubergine">
            {report.health.database.connected ? "Connected" : "Degraded"}
          </p>
          <p className="mt-1 text-xs text-charcoal/65">
            DB: {report.health.databaseName} ·{" "}
            {report.health.database.latencyMs !== null
              ? `${report.health.database.latencyMs}ms ping`
              : "n/a"}
          </p>
        </div>

        <div className="rounded-2xl border border-blush/60 bg-ivory p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal/70">
            <span>Integrations</span>
            <Activity className="h-4 w-4 text-plum" />
          </div>
          <p className="mt-2 text-xs text-charcoal/80">
            Email (Resend):{" "}
            <strong>
              {report.health.integrations.emailConfigured
                ? "Configured"
                : "Not Configured"}
            </strong>
          </p>
          <p className="mt-1 text-xs text-charcoal/80">
            Shiprocket:{" "}
            <strong>
              {report.health.integrations.shiprocketConfigured
                ? "Configured"
                : "Manual Mode"}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl border border-blush/60 bg-ivory p-5">
          <p className="text-xs font-semibold text-charcoal/70">
            Platform Error Queue
          </p>
          <p className="mt-2 font-serif text-2xl font-semibold text-aubergine">
            {report.counters.openErrors} Open
          </p>
          <p className="mt-1 text-xs text-charcoal/65">
            {report.counters.retriedErrors} retried ·{" "}
            {report.counters.resolvedErrors} resolved
          </p>
        </div>

        <div className="rounded-2xl border border-blush/60 bg-ivory p-5">
          <p className="text-xs font-semibold text-charcoal/70">
            Email Delivery Ledger
          </p>
          <p className="mt-2 font-serif text-2xl font-semibold text-aubergine">
            {report.counters.failedEmails} Failed
          </p>
          <p className="mt-1 text-xs text-charcoal/65">
            {report.counters.sentEmails} sent ·{" "}
            {report.counters.skippedEmails} unconfigured
          </p>
        </div>
      </section>

      {/* Centralized Errors List */}
      <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
        <h2 className="font-serif text-xl font-semibold text-aubergine">
          Centralized Error &amp; Failed Operations Log
        </h2>
        {report.recentErrors.length === 0 ? (
          <p className="mt-4 text-xs text-charcoal/65">
            No unhandled API, email, or shipping failures recorded.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {report.recentErrors.map((err) => (
              <div
                key={err.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blush/55 bg-white p-4 text-xs"
              >
                <div>
                  <p className="font-semibold text-aubergine">
                    [{err.source.toUpperCase()}] {err.operation} · {err.retryStatus} (Attempts: {err.attempts})
                  </p>
                  <p className="mt-1 text-charcoal/80">{err.message}</p>
                  <p className="mt-0.5 text-[11px] text-charcoal/55">
                    {new Date(err.createdAt).toLocaleString("en-IN")}
                    {err.requestPath ? ` · ${err.requestPath}` : ""}
                  </p>
                </div>

                {err.retryStatus !== "RESOLVED" ? (
                  <div className="flex items-center gap-2">
                    {err.retryable && err.retryStatus === "OPEN" ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyId === err.id}
                        onClick={() => void triggerRetry("platform_error", err.id)}
                      >
                        Retry
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === err.id}
                      onClick={() =>
                        void triggerRetry("platform_error", err.id, true)
                      }
                    >
                      Mark Resolved
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Failed Email Logs */}
      {report.failedEmailLogs.length > 0 ? (
        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            Failed &amp; Unsent Email Operations
          </h2>
          <div className="mt-4 space-y-2.5">
            {report.failedEmailLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blush/55 bg-white p-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-aubergine">
                    {log.template} → {log.recipientEmail} ({log.status})
                  </p>
                  <p className="text-charcoal/70">{log.errorMessage ?? log.subject}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busyId === log.id}
                  onClick={() => void triggerRetry("email_log", log.id)}
                >
                  Retry Email
                </Button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
