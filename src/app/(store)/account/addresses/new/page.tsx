import type { Metadata } from "next";
import { AccountShell } from "@/components/account/account-shell";
import { AddressForm } from "@/components/account/address-form";
import { requireAuth } from "@/lib/auth";
import { sanitizeRedirectPath } from "@/lib/security";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Add Delivery Address",
  description: "Add a new Indian delivery address to your URBAN THREADS account.",
};

interface NewAddressPageProps {
  searchParams: Promise<{
    returnTo?: string;
  }>;
}

export default async function NewAccountAddressPage({
  searchParams,
}: NewAddressPageProps) {
  const params = await searchParams;
  const returnTo = sanitizeRedirectPath(params.returnTo, "/account/addresses");
  const user = await requireAuth("/account/addresses/new");

  return (
    <AccountShell
      user={user}
      title="New Address"
      subtitle="Save a new doorstep delivery address for faster checkout."
    >
      <AddressForm
        mode="create"
        defaultRecipient={{
          fullName: user.fullName,
          phoneNumber: user.phone,
        }}
        returnTo={returnTo}
      />
    </AccountShell>
  );
}
