import type { Metadata } from "next";
import { AdminProductForm } from "@/components/admin/admin-product-form";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import {
  listAdminCategories,
  type AdminCategoryItem,
} from "@/lib/services/categories";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Add Product",
  description: "Add a new garment to the URBAN THREADS catalog.",
};

export default async function AdminNewProductPage() {
  const adminUser = await requireAdminAuth("/admin/products/new");

  let categories: AdminCategoryItem[] = [];
  if (isMongoConfigured()) {
    try {
      categories = await listAdminCategories(adminUser);
    } catch (error) {
      console.error("[Admin New Product] Categories load error:", error);
    }
  }

  return <AdminProductForm mode="create" categories={categories} />;
}
