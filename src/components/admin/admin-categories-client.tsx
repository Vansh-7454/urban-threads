"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  FolderTree,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AdminImageField } from "@/components/admin/admin-image-picker";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { AdminCategoryItem } from "@/lib/services/categories";
import { cn, slugify } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedCategory } from "@/types/catalog";

interface AdminCategoriesClientProps {
  initialCategories: AdminCategoryItem[];
}

export function AdminCategoriesClient({
  initialCategories,
}: AdminCategoriesClientProps) {
  const [categories, setCategories] =
    useState<AdminCategoryItem[]>(initialCategories);
  const [banner, setBanner] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // Add / Edit Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCategory, setEditingCategory] =
    useState<AdminCategoryItem | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [displayOrder, setDisplayOrder] = useState("0");
  const [parentId, setParentId] = useState<string>("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Delete Modal State
  const [deletingCategory, setDeletingCategory] =
    useState<AdminCategoryItem | null>(null);
  const [reassignTo, setReassignTo] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function refreshCategories() {
    const res = await fetch("/api/admin/categories", {
      credentials: "same-origin",
      cache: "no-store",
    });
    const payload = (await res.json()) as ApiResponse<{
      categories: AdminCategoryItem[];
    }>;
    if (res.ok && payload.success) {
      setCategories(payload.data.categories);
    }
  }

  function openCreateModal() {
    setEditingCategory(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setDescription("");
    setImage("");
    setDisplayOrder(String(categories.length + 1));
    setParentId("");
    setIsActive(true);
    setEditorOpen(true);
  }

  function openEditModal(cat: AdminCategoryItem) {
    setEditingCategory(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setSlugTouched(true);
    setDescription(cat.description);
    setImage(cat.image);
    setDisplayOrder(String(cat.displayOrder));
    setParentId(cat.parentId ?? "");
    setIsActive(cat.isActive);
    setEditorOpen(true);
  }

  async function handleSaveCategory(event: FormEvent) {
    event.preventDefault();
    setBanner(null);
    setSaving(true);

    try {
      const payload = {
        name: name.trim(),
        slug: slugify(slug || name),
        description: description.trim(),
        image: image.trim(),
        displayOrder: Math.max(0, Math.floor(Number(displayOrder) || 0)),
        parentId: parentId ? parentId : null,
        isActive,
      };

      const endpoint = editingCategory
        ? `/api/admin/categories/${editingCategory.id}`
        : "/api/admin/categories";
      const method = editingCategory ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as ApiResponse<{
        category: SerializedCategory;
      }>;

      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Failed to save category.",
        });
        return;
      }

      setEditorOpen(false);
      await refreshCategories();
      setBanner({
        tone: "success",
        text: editingCategory
          ? `Updated "${json.data.category.name}".`
          : `Created "${json.data.category.name}".`,
      });
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while saving category.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(cat: AdminCategoryItem) {
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      const json = (await res.json()) as ApiResponse<{
        category: SerializedCategory;
      }>;
      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Could not update category status.",
        });
        return;
      }
      setCategories((prev) =>
        prev.map((c) =>
          c.id === cat.id ? { ...c, isActive: json.data.category.isActive } : c,
        ),
      );
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while updating category status.",
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCategory) return;
    if (deletingCategory.productCount > 0 && !reassignTo) {
      setBanner({
        tone: "error",
        text: "Select a target category to reassign linked products before deleting.",
      });
      return;
    }

    setDeleting(true);
    setBanner(null);
    try {
      const qs = reassignTo
        ? `?reassignTo=${encodeURIComponent(reassignTo)}`
        : "";
      const res = await fetch(
        `/api/admin/categories/${deletingCategory.id}${qs}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );
      const json = (await res.json()) as ApiResponse<{
        deleted: true;
        reassignedProducts: number;
      }>;

      if (!res.ok || !json.success) {
        setBanner({
          tone: "error",
          text: !json.success
            ? json.error.message
            : "Failed to delete category.",
        });
        return;
      }

      const movedMsg =
        json.data.reassignedProducts > 0
          ? ` (${json.data.reassignedProducts} products reassigned)`
          : "";
      setBanner({
        tone: "success",
        text: `Deleted category "${deletingCategory.name}"${movedMsg}.`,
      });
      setDeletingCategory(null);
      setReassignTo("");
      await refreshCategories();
    } catch {
      setBanner({
        tone: "error",
        text: "Network error while deleting category.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full bg-ivory px-3.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-plum uppercase shadow-2xs">
            Catalog Taxonomy
          </span>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-aubergine sm:text-4xl">
            Store <span className="italic text-plum">Categories</span>
          </h1>
          <p className="mt-1 text-sm text-charcoal/75">
            Organize storefront navigation, display ordering, and safe product
            reassignment.
          </p>
        </div>

        <Button type="button" onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          <span>Add Category</span>
        </Button>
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

      {categories.length === 0 ? (
        <EmptyState
          icon={<FolderTree className="h-5 w-5" />}
          title="No categories configured"
          description="Create your first garment category to organize products."
          actionLabel="Create Category"
          onAction={openCreateModal}
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-blush/60 bg-ivory shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-blush/50 bg-peach/45 text-[11px] font-semibold tracking-[0.12em] text-aubergine uppercase">
                <tr>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-4 py-4">Slug</th>
                  <th className="px-4 py-4">Display Order</th>
                  <th className="px-4 py-4">Products</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/35">
                {categories.map((cat) => (
                  <tr
                    key={cat.id}
                    className="transition-colors hover:bg-peach/20"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3.5">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-blush/50 bg-peach/40">
                          {cat.image.startsWith("/") ||
                          cat.image.startsWith("https://") ? (
                            <Image
                              src={cat.image}
                              alt={cat.name}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-aubergine">
                            {cat.name}
                          </p>
                          <p className="line-clamp-1 max-w-xs text-xs text-charcoal/65">
                            {cat.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 font-mono text-xs text-charcoal/75">
                      /{cat.slug}
                    </td>
                    <td className="px-4 py-4 text-xs font-semibold text-aubergine">
                      #{cat.displayOrder}
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-full bg-peach/70 px-2.5 py-0.5 text-xs font-semibold text-aubergine">
                        {cat.productCount}{" "}
                        {cat.productCount === 1 ? "product" : "products"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(cat)}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                          cat.isActive
                            ? "bg-sage/30 text-charcoal hover:bg-sage/45"
                            : "bg-charcoal/10 text-charcoal/60 hover:bg-charcoal/20",
                        )}
                      >
                        {cat.isActive ? "Active" : "Hidden"}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(cat)}
                          title="Edit category"
                          className="rounded-xl border border-blush/70 p-2 text-charcoal/75 transition-colors hover:border-plum hover:text-aubergine cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeletingCategory(cat);
                            setReassignTo("");
                          }}
                          title="Delete category"
                          className="rounded-xl border border-blush/70 p-2 text-error/80 transition-colors hover:border-error hover:bg-error/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {editorOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aubergine/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveCategory}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-blush/70 bg-ivory p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-semibold text-aubergine">
                {editingCategory ? "Edit Category" : "New Category"}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-full p-1.5 text-charcoal/65 hover:bg-peach cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Name *
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slugTouched) setSlug(slugify(e.target.value));
                  }}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Slug *
                </span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 font-mono text-xs"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Description *
              </span>
              <textarea
                required
                minLength={4}
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              />
            </label>

            <div className="space-y-4">
              <AdminImageField
                folder="categories"
                label="Category Photo"
                required
                value={image}
                onChange={setImage}
                helperText="Upload a photo or select one from your studio library."
              />

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-charcoal/75">
                  Display Order
                </span>
                <input
                  type="number"
                  min={0}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-charcoal/75 uppercase">
                Parent Category (Optional)
              </span>
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2 text-sm"
              >
                <option value="">Top-Level Category</option>
                {categories
                  .filter((c) => c.id !== editingCategory?.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>

            <label className="flex items-center gap-2.5 pt-1 text-sm text-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-plum"
              />
              <span>Visible on storefront navigation</span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditorOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : editingCategory ? (
                  "Save Category"
                ) : (
                  "Create Category"
                )}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Safe Delete / Reassign Modal */}
      {deletingCategory ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-aubergine/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-blush/70 bg-ivory p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-error/15 text-error">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-serif text-2xl font-semibold text-aubergine">
                  Delete &ldquo;{deletingCategory.name}&rdquo;?
                </h2>
                <p className="mt-1 text-sm text-charcoal/75">
                  {deletingCategory.productCount > 0
                    ? `This category currently contains ${deletingCategory.productCount} products. To prevent orphaned products, select another category to reassign them to before deleting.`
                    : "No products reference this category. It can be permanently deleted."}
                </p>
              </div>
            </div>

            {deletingCategory.productCount > 0 ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-charcoal/75 uppercase">
                  Reassign Products To *
                </span>
                <select
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  className="w-full rounded-xl border border-blush/80 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">Select destination category...</option>
                  {categories
                    .filter((c) => c.id !== deletingCategory.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (/{c.slug})
                      </option>
                    ))}
                </select>
              </label>
            ) : null}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeletingCategory(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={
                  deleting ||
                  (deletingCategory.productCount > 0 && !reassignTo)
                }
                onClick={() => void handleConfirmDelete()}
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : deletingCategory.productCount > 0 ? (
                  "Reassign & Delete"
                ) : (
                  "Delete Category"
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
