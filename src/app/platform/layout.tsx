import type { Metadata } from "next";
import { PlatformShell } from "@/components/platform/platform-shell";
import { requirePlatformAdminAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function PlatformLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const superAdmin = await requirePlatformAdminAuth("/platform");
  return <PlatformShell superAdmin={superAdmin}>{children}</PlatformShell>;
}
