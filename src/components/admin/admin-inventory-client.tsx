"use client";

import { useCallback, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  History,
  Loader2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { AdminInventoryListResult } from "@/lib/services/admin-inventory";
import { cn } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type {
  AdminInventoryRow,
  SerializedInventoryLog,
} from "@/types/admin";

type StockFilterValue = "ALL" | "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

interface AdminInventoryClientProps {
  initialData: AdminInventoryListResult;
  initialStockFilter?: StockFilterValue;
}

export function AdminInventoryClient({
  initialData,
  initialStockFilter = "ALL",
}: AdminInventoryClientProps) {
  const [data, setData] = useState<AdminInventoryListResult>(initialData);
  const [searchInput, setSearchInput] = useState("");
  const [stockFilter, setStockFilter] =
    useState<StockFilterValue>(initialStockFilter);
  const [loading, setLoading] = useState(false);

  // Adjust Modal
  const [selectedRow, setSelectedRow] = useState<AdminInventoryRow | null>(
    null,
  );
  const [newStockInput, setNewStockInput] = useState("0");
  const [reasonInput, setReasonInput] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  // Bulk Stock Selection & Modal
  const [selectedBulkRows, setSelectedBulkRows] = useState<
    Record<string, { row: AdminInventoryRow; newStock: string }>
  >({});
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkReasonInput, setBulkReasonInput] = useState(
    "Warehouse batch restock",
  );
  const [bulkSaving, setBulkSaving] = useState(false);

  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const fetchInventory = useCallback(
    async (params: {
      page: number;
      search: string;
      stockFilter: StockFilterValue;
    }) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(params.page));
        qs.set("limit", "30");
        qs.set("stockFilter", params.stockFilter);
        if (params.search.trim()) qs.set("search", params.search.trim());

        const res = await fetch(`/api/admin/inventory?${qs.toString()}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const payload =
          (await res.json()) as ApiResponse<AdminInventoryListResult>;
        if (res.ok && payload.success) {
          setData(payload.data);
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    void fetchInventory({ page: 1, search: searchInput, stockFilter });
  }

  function handleSelectFilter(next: StockFilterValue) {
    setStockFilter(next);
    void fetchInventory({ page: 1, search: searchInput, stockFilter: next });
  }

  function openAdjustModal(row: AdminInventoryRow) {
    setSelectedRow(row);
    setNewStockInput(String(row.availableStock));
    setReasonInput("");
  }

  function toggleBulkRow(row: AdminInventoryRow) {
    setSelectedBulkRows((prev) => {
      if (prev[row.rowKey]) {
        const next = { ...prev };
        delete next[row.rowKey];
        return next;
      }
      return {
        ...prev,
        [row.rowKey]: { row, newStock: String(row.availableStock) },
      };
    });
  }

  async function handleConfirmBulkAdjustment(event: FormEvent) {
    event.preventDefault();
    const entries = Object.values(selectedBulkRows);
    if (entries.length === 0 || bulkSaving) return;

    if (bulkReasonInput.trim().length < 2) {
      setBanner({
        tone: "error",
        text: "Provide a reason for this bulk adjustment.",
      });
      return;
    }

    const items = entries.map((entry) => ({
      productId: entry.row.productId,
      variantSku: entry.row.variantSku,
      newStock: Math.max(0, Math.floor(Number(entry.newStock) || 0)),
    }));

    setBulkSaving(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/inventory/bulk", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: bulkReasonInput.trim(),
          items,
        }),
      });
      const json = (await res.json()) as ApiResponse<{ updatedCount: number }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success ? json.error.message : "Bulk stock update failed.",
        });
        return;
      }

      setBulkModalOpen(false);
      setSelectedBulkRows({});
      setBanner({
        tone: "success",
        text: `Bulk-updated ${json.data.updatedCount} SKU/variant stock counts cleanly.`,
      });
      await fetchInventory({
        page: data.pagination.page,
        search: searchInput,
        stockFilter,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error during bulk stock update.",
      });
    } finally {
      setBulkSaving(false);
    }
  }

  async function handleConfirmAdjustment(event: FormEvent) {
    event.preventDefault();
    if (!selectedRow) return;

    const parsedStock = Number(newStockInput);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setBanner({
        tone: "error",
        text: "Stock quantity must be a whole non-negative number (0 or higher).",
      });
      return;
    }

    if (reasonInput.trim().length < 2) {
      setBanner({
        tone: "error",
        text: "Please enter a brief reason for this stock adjustment.",
      });
      return;
    }

    setAdjusting(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedRow.productId,
          variantSku: selectedRow.variantSku,
          size: selectedRow.size,
          color: selectedRow.color,
          newStock: parsedStock,
          reason: reasonInput.trim(),
        }),
      });

      const json = (await res.json()) as ApiResponse<{
        updatedStock: number;
        productTotalStock: number;
        log: SerializedInventoryLog;
      }>;

      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Failed to update inventory.",
        });
        return;
      }

      setBanner({
        tone: "success",
        text: `Updated stock for ${selectedRow.productName}${selectedRow.variantSku ? ` (${selectedRow.variantSku})` : ""} to ${json.data.updatedStock} units.`,
      });
      setSelectedRow(null);
      await fetchInventory({
        page: data.pagination.page,
        search: searchInput,
        stockFilter,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while adjusting stock.",
      });
    } finally {
      setAdjusting(false);
    }
  }

  const { rows, recentLogs, summary, pagination } = data;
  const bulkCount = Object.keys(selectedBulkRows).length;

  return (
    <div className="space-y-7">
      <header>
        <span className="inline-block rounded-full bg-ivory px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase shadow-2xs">
          Warehouse &amp; Stock Control
        </span>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
          Inventory <span className="italic text-plum">Management</span>
        </h1>
        <p className="mt-1 text-sm text-charcoal/75">
          Monitor SKU &amp; variant stock levels (low-stock threshold: ≤{" "}
          {summary.lowStockThreshold} units), adjust counts safely, and audit
          warehouse logs.
        </p>
      </header>

      {banner ? (
        <div
          role="status"
          className={cn(
            "rounded-2xl border px-4 py-3 text-sm",
            banner.tone === "success"
              ? "border-sage/60 bg-sage/15 text-charcoal"
              : "border-error/40 bg-error/10 text-error",
          )}
        >
          {banner.text}
        </div>
      ) : null}

      {/* Summary Filter Cards */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {[
          {
            key: "ALL" as const,
            label: "All SKUs / Variants",
            count: summary.totalRows,
            accent: "text-aubergine",
          },
          {
            key: "IN_STOCK" as const,
            label: "Healthy Stock",
            count: summary.inStock,
            accent: "text-charcoal",
          },
          {
            key: "LOW_STOCK" as const,
            label: `Low Stock (≤ ${summary.lowStockThreshold})`,
            count: summary.lowStock,
            accent: "text-caramel",
          },
          {
            key: "OUT_OF_STOCK" as const,
            label: "Out of Stock",
            count: summary.outOfStock,
            accent: "text-error",
          },
        ].map((card) => {
          const active = stockFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleSelectFilter(card.key)}
              className={cn(
                "rounded-2xl border p-4 text-left transition-all cursor-pointer",
                active
                  ? "border-plum bg-peach/55 shadow-sm"
                  : "border-blush/60 bg-ivory hover:border-plum/50",
              )}
            >
              <p className="text-[11px] font-semibold tracking-wider text-charcoal/65 uppercase">
                {card.label}
              </p>
              <p
                className={cn(
                  "mt-1 font-serif text-3xl font-semibold",
                  card.accent,
                )}
              >
                {card.count}
              </p>
            </button>
          );
        })}
      </section>

      {/* Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-wrap items-center gap-3 rounded-3xl border border-blush/60 bg-ivory p-4 shadow-2xs"
      >
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search product name, master SKU, variant SKU, or category..."
            className="w-full rounded-xl border border-blush/75 bg-white py-2.5 pr-3.5 pl-10 text-sm text-charcoal focus:border-plum focus:outline-none"
          />
        </div>
        <Button type="submit" size="sm" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
        </Button>
        {bulkCount > 0 ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setBulkModalOpen(true)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Bulk Update ({bulkCount})</span>
          </Button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setSearchInput("");
            setStockFilter("ALL");
            void fetchInventory({ page: 1, search: "", stockFilter: "ALL" });
          }}
          title="Reset filters"
          className="rounded-full border border-blush/75 p-2.5 text-charcoal/70 hover:border-plum cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </form>

      {/* Stock Rows Table */}
      {rows.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-5 w-5" />}
          title="No matching inventory items"
          description="Try clearing your search or selecting another stock status filter."
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-blush/60 bg-ivory shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-blush/50 bg-peach/45 text-[11px] font-semibold tracking-[0.12em] text-aubergine uppercase">
                <tr>
                  <th className="w-10 px-4 py-4">Sel.</th>
                  <th className="px-5 py-4">Product</th>
                  <th className="px-4 py-4">SKU</th>
                  <th className="px-4 py-4">Variant</th>
                  <th className="px-4 py-4">Available</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {rows.map((row) => (
                  <tr
                    key={row.rowKey}
                    className="transition-colors hover:bg-peach/20"
                  >
                    <td className="px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedBulkRows[row.rowKey])}
                        onChange={() => toggleBulkRow(row)}
                        aria-label={`Select ${row.productName} ${row.size}`}
                        className="h-4 w-4 accent-plum cursor-pointer"
                      />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-blush/50 bg-peach/40">
                          {row.productImage ? (
                            <Image
                              src={row.productImage}
                              alt={row.productName}
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : null}
                        </div>
                        <div>
                          <p className="font-medium text-aubergine">
                            {row.productName}
                          </p>
                          <p className="text-[11px] text-charcoal/55">
                            Total product stock: {row.productTotalStock}
                            {!row.isActive ? " · Archived" : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-charcoal/80">
                      {row.variantSku || row.sku}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-charcoal/80">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full border border-charcoal/20"
                          style={{ backgroundColor: row.colorHex }}
                        />
                        <span>
                          {row.color} · {row.size}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-serif text-lg font-semibold text-aubergine">
                      {row.availableStock}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          row.stockStatus === "OUT_OF_STOCK"
                            ? "bg-error/15 text-error"
                            : row.stockStatus === "LOW_STOCK"
                              ? "bg-caramel/20 text-caramel"
                              : "bg-sage/30 text-charcoal",
                        )}
                      >
                        {row.stockStatus === "OUT_OF_STOCK"
                          ? "Out of Stock"
                          : row.stockStatus === "LOW_STOCK"
                            ? "Low Stock"
                            : "In Stock"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openAdjustModal(row)}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Update</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-blush/45 bg-peach/30 px-6 py-3.5 text-xs text-charcoal">
              <span>
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} rows)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() =>
                    void fetchInventory({
                      page: pagination.page - 1,
                      search: searchInput,
                      stockFilter,
                    })
                  }
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    pagination.page >= pagination.totalPages || loading
                  }
                  onClick={() =>
                    void fetchInventory({
                      page: pagination.page + 1,
                      search: searchInput,
                      stockFilter,
                    })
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

      {/* Inventory Adjustment Audit Log */}
      <section className="space-y-3 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-plum" />
          <h2 className="font-serif text-xl font-semibold text-aubergine">
            Recent Inventory Update History
          </h2>
        </div>

        {recentLogs.length === 0 ? (
          <p className="text-xs text-charcoal/65">
            Manual stock updates performed by administrators will be logged here
            with timestamps and reasons.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-blush/40 text-[10px] font-semibold tracking-wider text-charcoal/60 uppercase">
                <tr>
                  <th className="py-2.5 pr-4">When</th>
                  <th className="px-3 py-2.5">Item / SKU</th>
                  <th className="px-3 py-2.5">Change</th>
                  <th className="px-3 py-2.5">Reason</th>
                  <th className="py-2.5 pl-3 text-right">Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/30">
                {recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-charcoal/65">
                      {new Date(log.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-aubergine">
                        {log.productName}
                      </span>
                      <span className="ml-1.5 font-mono text-charcoal/60">
                        ({log.variantSku || log.sku})
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono">
                      {log.previousStock} →{" "}
                      <strong className="text-aubergine">{log.newStock}</strong>{" "}
                      <span
                        className={cn(
                          "ml-1",
                          log.delta >= 0 ? "text-plum" : "text-error",
                        )}
                      >
                        ({log.delta >= 0 ? `+${log.delta}` : log.delta})
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-charcoal/80">
                      {log.reason}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-charcoal/70">
                      {log.adminName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Adjust Stock Modal */}
      {selectedRow ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aubergine/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmAdjustment}
            className="w-full max-w-md space-y-4 rounded-3xl border border-blush/70 bg-ivory p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-aubergine">
                  Adjust Stock Quantity
                </h2>
                <p className="mt-0.5 text-xs text-charcoal/70">
                  {selectedRow.productName} ·{" "}
                  <span className="font-mono">
                    {selectedRow.variantSku || selectedRow.sku}
                  </span>{" "}
                  ({selectedRow.color} / {selectedRow.size})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="rounded-full p-1.5 text-charcoal/65 hover:bg-peach cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-peach/45 px-4 py-3 text-xs text-charcoal">
              Current available stock:{" "}
              <strong className="text-aubergine">
                {selectedRow.availableStock} units
              </strong>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                New Stock Quantity *
              </span>
              <input
                type="number"
                required
                min={0}
                max={100000}
                step={1}
                value={newStockInput}
                onChange={(e) => setNewStockInput(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm font-semibold text-aubergine"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Adjustment Reason *
              </span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={240}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="e.g. New atelier batch received / Physical stock count"
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedRow(null)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={adjusting}>
                {adjusting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Save Stock"
                )}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Bulk Adjust Modal */}
      {bulkModalOpen && bulkCount > 0 ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aubergine/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmBulkAdjustment}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl border border-blush/70 bg-ivory p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-aubergine">
                  Bulk Inventory Update ({bulkCount} Items)
                </h2>
                <p className="mt-0.5 text-xs text-charcoal/70">
                  Update quantities across selected variants in one logged warehouse batch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="rounded-full p-1.5 text-charcoal/65 hover:bg-peach cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {Object.values(selectedBulkRows).map(({ row, newStock }) => (
                <div
                  key={row.rowKey}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-blush/60 bg-white px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-aubergine">
                      {row.productName}
                    </p>
                    <p className="text-[11px] text-charcoal/65">
                      {row.variantSku || row.sku} · {row.color} / {row.size} (Current:{" "}
                      {row.availableStock})
                    </p>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    required
                    value={newStock}
                    onChange={(e) =>
                      setSelectedBulkRows((prev) => ({
                        ...prev,
                        [row.rowKey]: { row, newStock: e.target.value },
                      }))
                    }
                    className="w-24 rounded-xl border border-blush/80 bg-peach/25 px-2.5 py-1.5 text-right font-semibold text-aubergine"
                  />
                </div>
              ))}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Batch Adjustment Reason *
              </span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={240}
                value={bulkReasonInput}
                onChange={(e) => setBulkReasonInput(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3.5 py-2.5 text-sm"
              />
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setBulkModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={bulkSaving}>
                {bulkSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  `Save ${bulkCount} Stock Updates`
                )}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
