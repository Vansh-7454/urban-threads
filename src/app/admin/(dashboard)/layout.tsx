import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminAuth } from "@/lib/auth";
import { resolveAdminStoreScope } from "@/lib/services/stores";
import type { StoreStatus } from "@/types/saas";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminDashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const adminUser = await requireAdminAuth("/admin");
  let storeStatus: StoreStatus = "ACTIVE";
  try {
    const store = await resolveAdminStoreScope(adminUser);
    storeStatus = store.status;
  } catch {
    storeStatus = "ACTIVE";
  }

  return (
    <AdminShell adminUser={adminUser} storeStatus={storeStatus}>
      {children}
    </AdminShell>
  );
}
