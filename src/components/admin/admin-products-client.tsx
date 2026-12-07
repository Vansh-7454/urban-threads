"use client";

import { useCallback, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { AdminCategoryItem } from "@/lib/services/categories";
import { cn, formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedProduct } from "@/types/catalog";

export interface AdminProductsListData {
  products: SerializedProduct[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface AdminProductsClientProps {
  initialData: AdminProductsListData;
  categories: AdminCategoryItem[];
  initialSearch?: string;
}

export function AdminProductsClient({
  initialData,
  categories,
  initialSearch = "",
}: AdminProductsClientProps) {
  const [data, setData] = useState<AdminProductsListData>(initialData);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [loading, setLoading] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    useState<SerializedProduct | null>(null);

  const categoryNameById = new Map(
    categories.map((cat) => [cat.id, cat.name] as const),
  );

  const fetchProducts = useCallback(
    async (params: {
      page: number;
      search: string;
      categoryId: string;
      status: "all" | "active" | "inactive";
    }) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set("page", String(params.page));
        qs.set("limit", "15");
        qs.set("status", params.status);
        if (params.search.trim()) qs.set("search", params.search.trim());
        if (params.categoryId) qs.set("categoryId", params.categoryId);

        const res = await fetch(`/api/admin/products?${qs.toString()}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const payload =
          (await res.json()) as ApiResponse<AdminProductsListData>;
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
    void fetchProducts({
      page: 1,
      search: searchInput,
      categoryId: categoryFilter,
      status: statusFilter,
    });
  }

  function handleReset() {
    setSearchInput("");
    setCategoryFilter("");
    setStatusFilter("all");
    void fetchProducts({
      page: 1,
      search: "",
      categoryId: "",
      status: "all",
    });
  }

  async function handleQuickToggle(
    product: SerializedProduct,
    field: "isActive" | "isFeatured" | "isNewArrival",
  ) {
    setBusyProductId(product.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !product[field] }),
      });
      const payload = (await res.json()) as ApiResponse<{
        product: SerializedProduct;
      }>;
      if (!res.ok || !payload.success) {
        setBanner({
          tone: "error",
          text: !payload.success
            ? payload.error.message
            : "Failed to update product.",
        });
        return;
      }

      setData((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === product.id ? payload.data.product : p,
        ),
      }));
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while updating product flag.",
      });
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDeleteProduct) return;
    const target = confirmDeleteProduct;
    setBusyProductId(target.id);
    setBanner(null);

    try {
      const res = await fetch(`/api/admin/products/${target.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const payload = (await res.json()) as ApiResponse<{
        action: "deleted" | "archived";
        message: string;
      }>;

      if (!res.ok || !payload.success) {
        setBanner({
          tone: "error",
          text: !payload.success
            ? payload.error.message
            : "Could not delete or archive product.",
        });
        return;
      }

      setBanner({ tone: "success", text: payload.data.message });
      setConfirmDeleteProduct(null);
      await fetchProducts({
        page: data.pagination.page,
        search: searchInput,
        categoryId: categoryFilter,
        status: statusFilter,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while removing product.",
      });
    } finally {
      setBusyProductId(null);
    }
  }

  const { products, pagination } = data;

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-ivory px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase shadow-2xs">
            Catalog Management
          </span>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
            Store <span className="italic text-plum">Products</span>
          </h1>
          <p className="mt-1 text-sm text-charcoal/75">
            Create, edit, merchandise, and safely archive garments across your
            catalog.
          </p>
        </div>

        <Link
          href="/admin/products/new"
          className={buttonClasses({ variant: "primary", size: "md" })}
        >
          <Plus className="h-4 w-4" />
          <span>Add Product</span>
        </Link>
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

      {/* Filters */}
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 gap-3 rounded-3xl border border-blush/60 bg-ivory p-4 shadow-2xs sm:grid-cols-12 sm:p-5"
      >
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-charcoal/45" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by product name, SKU, or slug..."
            aria-label="Search products"
            className="w-full rounded-xl border border-blush/75 bg-white py-2.5 pr-3.5 pl-10 text-sm text-charcoal placeholder:text-charcoal/45 focus:border-plum focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            value={categoryFilter}
            aria-label="Filter by category"
            onChange={(e) => {
              const next = e.target.value;
              setCategoryFilter(next);
              void fetchProducts({
                page: 1,
                search: searchInput,
                categoryId: next,
                status: statusFilter,
              });
            }}
            className="w-full rounded-xl border border-blush/75 bg-white px-3 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <select
            value={statusFilter}
            aria-label="Filter by status"
            onChange={(e) => {
              const next = e.target.value as "all" | "active" | "inactive";
              setStatusFilter(next);
              void fetchProducts({
                page: 1,
                search: searchInput,
                categoryId: categoryFilter,
                status: next,
              });
            }}
            className="w-full rounded-xl border border-blush/75 bg-white px-3 py-2.5 text-sm text-charcoal focus:border-plum focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Archived / Inactive</option>
          </select>
        </div>

        <div className="flex items-center gap-2 sm:col-span-2">
          <Button
            type="submit"
            size="sm"
            disabled={loading}
            className="flex-1 py-2.5"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </Button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset filters"
            aria-label="Reset filters"
            className="rounded-full border border-blush/75 p-2.5 text-charcoal/70 transition-colors hover:border-plum hover:text-aubergine cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </form>

      {/* Product Table */}
      {products.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-5 w-5" />}
          title="No products found"
          description="Add a new garment or adjust your search and category filters."
          actionLabel="Add First Product"
          actionHref="/admin/products/new"
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-blush/60 bg-ivory shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-blush/50 bg-peach/45 text-[11px] font-semibold tracking-[0.12em] text-aubergine uppercase">
                <tr>
                  <th className="px-5 py-4">Product</th>
                  <th className="px-4 py-4">Category</th>
                  <th className="px-4 py-4">Price</th>
                  <th className="px-4 py-4">Stock</th>
                  <th className="px-4 py-4">Flags</th>
                  <th className="px-4 py-4">Visibility</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {products.map((product) => {
                  const isBusy = busyProductId === product.id;
                  const imgUrl = product.images[0]?.url || product.thumbnail;
                  const catLabel =
                    categoryNameById.get(product.categoryId) ||
                    product.categorySlug;

                  return (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-peach/20"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3.5">
                          <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-xl border border-blush/50 bg-peach/40">
                            {imgUrl ? (
                              <Image
                                src={imgUrl}
                                alt={product.name}
                                fill
                                sizes="44px"
                                className="object-cover"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-aubergine">
                              {product.name}
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-charcoal/60">
                              {product.sku} · /{product.slug}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-xs font-medium text-charcoal/80 capitalize">
                        {catLabel}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-serif text-base font-semibold text-aubergine">
                          {formatINR(product.price)}
                        </p>
                        {product.compareAtPrice ? (
                          <p className="text-xs text-charcoal/45 line-through">
                            {formatINR(product.compareAtPrice)}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            product.stock <= 0
                              ? "bg-error/15 text-error"
                              : product.stock <= 5
                                ? "bg-caramel/20 text-caramel"
                                : "bg-sage/25 text-charcoal",
                          )}
                        >
                          {product.stock} units
                        </span>
                        {product.variants && product.variants.length > 0 ? (
                          <p className="mt-0.5 text-[11px] text-charcoal/55">
                            {product.variants.length} SKU variants
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleQuickToggle(product, "isFeatured")
                            }
                            title="Toggle Featured"
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                              product.isFeatured
                                ? "border-plum bg-plum/15 text-aubergine"
                                : "border-blush/70 text-charcoal/55 hover:border-plum/60",
                            )}
                          >
                            <Star className="h-3 w-3" />
                            <span>Featured</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleQuickToggle(product, "isNewArrival")
                            }
                            title="Toggle New Arrival"
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                              product.isNewArrival
                                ? "border-caramel bg-caramel/15 text-caramel"
                                : "border-blush/70 text-charcoal/55 hover:border-caramel/60",
                            )}
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>New</span>
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickToggle(product, "isActive")
                          }
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                            product.isActive
                              ? "bg-sage/30 text-charcoal hover:bg-sage/45"
                              : "bg-charcoal/10 text-charcoal/60 hover:bg-charcoal/20",
                          )}
                        >
                          {product.isActive ? "Active" : "Archived"}
                        </button>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {product.isActive ? (
                            <Link
                              href={`/product/${product.slug}`}
                              target="_blank"
                              title="Preview on storefront"
                              className="rounded-xl border border-blush/70 p-2 text-charcoal/65 transition-colors hover:border-plum hover:text-aubergine"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          ) : null}
                          <Link
                            href={`/admin/products/${product.id}/edit`}
                            title="Edit product"
                            className="rounded-xl border border-blush/70 p-2 text-charcoal/75 transition-colors hover:border-plum hover:text-aubergine"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteProduct(product)}
                            title="Delete or archive product"
                            className="rounded-xl border border-blush/70 p-2 text-error/80 transition-colors hover:border-error hover:bg-error/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-blush/45 bg-peach/30 px-6 py-3.5 text-xs text-charcoal">
              <span>
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} products)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() =>
                    void fetchProducts({
                      page: pagination.page - 1,
                      search: searchInput,
                      categoryId: categoryFilter,
                      status: statusFilter,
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
                    void fetchProducts({
                      page: pagination.page + 1,
                      search: searchInput,
                      categoryId: categoryFilter,
                      status: statusFilter,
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

      {/* Delete / Archive Confirmation Modal */}
      {confirmDeleteProduct ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aubergine/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl border border-blush/70 bg-ivory p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-error/15 text-error">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-aubergine">
                  Remove Product?
                </h2>
                <p className="mt-1 text-sm text-charcoal/75">
                  You are removing{" "}
                  <strong className="text-aubergine">
                    {confirmDeleteProduct.name}
                  </strong>{" "}
                  ({confirmDeleteProduct.sku}). If historical orders reference
                  this garment, it will be safely archived instead of
                  permanently deleted.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmDeleteProduct(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={busyProductId === confirmDeleteProduct.id}
                onClick={() => void handleConfirmDelete()}
              >
                {busyProductId === confirmDeleteProduct.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Confirm Remove"
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
