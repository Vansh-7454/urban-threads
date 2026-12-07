import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccountShell } from "@/components/account/account-shell";
import { AddressForm } from "@/components/account/address-form";
import { requireAuth } from "@/lib/auth";
import { sanitizeRedirectPath } from "@/lib/security";
import { getCustomerAddressById } from "@/lib/services/addresses";
import { ServiceError } from "@/lib/services/errors";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit Delivery Address",
  description: "Update your saved URBAN THREADS delivery address.",
};

interface EditAddressPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    returnTo?: string;
  }>;
}

export default async function EditAccountAddressPage({
  params,
  searchParams,
}: EditAddressPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const returnTo = sanitizeRedirectPath(query.returnTo, "/account/addresses");
  const user = await requireAuth(`/account/addresses/${id}/edit`);

  let address;
  try {
    address = await getCustomerAddressById(user.id, id);
  } catch (error) {
    if (
      error instanceof ServiceError &&
      (error.status === 404 || error.status === 400)
    ) {
      notFound();
    }
    throw error;
  }

  return (
    <AccountShell
      user={user}
      title="Edit Address"
      subtitle="Update recipient, street, or PIN-code details for this delivery address."
    >
      <AddressForm mode="edit" initialAddress={address} returnTo={returnTo} />
    </AccountShell>
  );
}
