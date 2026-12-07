import type { Metadata } from "next";
import { AdminCategoriesClient } from "@/components/admin/admin-categories-client";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import {
  listAdminCategories,
  type AdminCategoryItem,
} from "@/lib/services/categories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Categories",
  description: "Manage URBAN THREADS product categories and navigation order.",
};

export default async function AdminCategoriesPage() {
  const adminUser = await requireAdminAuth("/admin/categories");

  let categories: AdminCategoryItem[] = [];
  if (isMongoConfigured()) {
    try {
      categories = await listAdminCategories(adminUser);
    } catch (error) {
      console.error("[Admin Categories] Initial load error:", error);
    }
  }

  return <AdminCategoriesClient initialCategories={categories} />;
}
