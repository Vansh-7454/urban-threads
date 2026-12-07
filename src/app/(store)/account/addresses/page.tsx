import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AddressListClient } from "@/components/account/address-list-client";
import { requireAuth } from "@/lib/auth";
import { listCustomerAddressesSafe } from "@/lib/services/addresses";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved Addresses",
  description: "Manage your Indian delivery addresses for URBAN THREADS.",
};

export default async function AccountAddressesPage() {
  const user = await requireAuth("/account/addresses");
  const addresses = await listCustomerAddressesSafe(user.id);

  return (
    <AccountShell
      user={user}
      title="Saved Addresses"
      subtitle="Manage your default and saved doorstep delivery addresses across India."
    >
      <AddressListClient initialAddresses={addresses} />
    </AccountShell>
  );
}
