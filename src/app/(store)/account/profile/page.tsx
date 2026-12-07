import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { ProfileForm } from "@/components/account/profile-form";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit Profile",
  description: "Update your URBAN THREADS customer profile details.",
};

export default async function AccountProfilePage() {
  const user = await requireAuth("/account/profile");

  return (
    <AccountShell
      user={user}
      title="Profile Settings"
      subtitle="Keep your personal name and Indian mobile contact details up to date."
    >
      <ProfileForm initialUser={user} />
    </AccountShell>
  );
}
