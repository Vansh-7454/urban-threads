import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminProductForm } from "@/components/admin/admin-product-form";
import { isMongoConfigured } from "@/config/env";
import { requireAdminAuth } from "@/lib/auth";
import { listAdminCategories } from "@/lib/services/categories";
import { ServiceError } from "@/lib/services/errors";
import { getAdminProductById } from "@/lib/services/products";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin · Edit Product",
  description: "Edit garment pricing, images, variants, and merchandising flags.",
};

interface AdminEditProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminEditProductPage({
  params,
}: AdminEditProductPageProps) {
  const { id } = await params;
  const adminUser = await requireAdminAuth(`/admin/products/${id}/edit`);

  if (!isMongoConfigured()) {
    notFound();
  }

  try {
    const [product, categories] = await Promise.all([
      getAdminProductById(id, adminUser),
      listAdminCategories(adminUser),
    ]);

    return (
      <AdminProductForm
        mode="edit"
        categories={categories}
        initialProduct={product}
      />
    );
  } catch (error) {
    if (
      error instanceof ServiceError &&
      (error.status === 404 || error.status === 400)
    ) {
      notFound();
    }
    throw error;
  }
}
