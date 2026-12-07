import type { Metadata } from "next";
import {
  AdminProductsClient,
  type AdminProductsListData,
} from "@/components/admin/admin-products-client";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import {
  listAdminCategories,
  type AdminCategoryItem,
} from "@/lib/services/categories";
import { listAdminProducts } from "@/lib/services/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Products",
  description: "Manage URBAN THREADS products, variants, pricing, and visibility.",
};

interface AdminProductsPageProps {
  searchParams: Promise<{
    search?: string;
  }>;
}

export default async function AdminProductsPage({
  searchParams,
}: AdminProductsPageProps) {
  const adminUser = await requireAdminAuth("/admin/products");
  const resolved = await searchParams;
  const initialSearch = resolved.search?.trim() ?? "";

  let initialData: AdminProductsListData = {
    products: [],
    pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
  };
  let categories: AdminCategoryItem[] = [];

  if (isMongoConfigured()) {
    try {
      const [productsResult, categoriesResult] = await Promise.all([
        listAdminProducts(
          {
            page: 1,
            limit: 15,
            search: initialSearch || undefined,
            status: "all",
          },
          adminUser,
        ),
        listAdminCategories(adminUser),
      ]);
      initialData = productsResult;
      categories = categoriesResult;
    } catch (error) {
      console.error("[Admin Products] Initial load error:", error);
    }
  }

  return (
    <AdminProductsClient
      initialData={initialData}
      categories={categories}
      initialSearch={initialSearch}
    />
  );
}
