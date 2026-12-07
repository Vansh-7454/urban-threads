import type { Metadata } from "next";
import { AdminInventoryClient } from "@/components/admin/admin-inventory-client";
import { requireAdminAuth } from "@/lib/auth";
import { listAdminInventory } from "@/lib/services/admin-inventory";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Inventory",
  description: "Track SKU & variant stock levels and audit warehouse updates.",
};

interface AdminInventoryPageProps {
  searchParams: Promise<{
    stockFilter?: string;
  }>;
}

export default async function AdminInventoryPage({
  searchParams,
}: AdminInventoryPageProps) {
  const adminUser = await requireAdminAuth("/admin/inventory");
  const resolved = await searchParams;

  const validFilters = new Set([
    "ALL",
    "IN_STOCK",
    "LOW_STOCK",
    "OUT_OF_STOCK",
  ]);
  const initialStockFilter = validFilters.has(resolved.stockFilter ?? "")
    ? (resolved.stockFilter as
        | "ALL"
        | "IN_STOCK"
        | "LOW_STOCK"
        | "OUT_OF_STOCK")
    : "ALL";

  const initialData = await listAdminInventory(
    {
      page: 1,
      limit: 30,
      stockFilter: initialStockFilter,
    },
    adminUser,
  );

  return (
    <AdminInventoryClient
      initialData={initialData}
      initialStockFilter={initialStockFilter}
    />
  );
}
