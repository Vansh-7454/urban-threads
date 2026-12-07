import type { Metadata } from "next";
import { CheckoutClient } from "@/components/checkout/checkout-client";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  description:
    "Select your Indian delivery address and review your Cash on Delivery order.",
};

export default async function CheckoutPage() {
  const user = await requireAuth("/checkout");

  return <CheckoutClient user={user} />;
}
