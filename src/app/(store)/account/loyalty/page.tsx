import type { Metadata } from "next";
import Link from "next/link";
import { Award, Gift, Sparkles } from "lucide-react";
import { AccountShell } from "@/components/account/account-shell";
import { requireAuth } from "@/lib/auth";
import { getCustomerLoyaltySummary } from "@/lib/services/loyalty";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Rewards & Loyalty Points",
  description: "Track your URBAN THREADS loyalty tier, earned points, and checkout discounts.",
};

export default async function AccountLoyaltyPage() {
  const user = await requireAuth("/account/loyalty");
  const loyalty = await getCustomerLoyaltySummary(user.id);

  return (
    <AccountShell
      user={user}
      title="Rewards & Points"
      subtitle="Earn 1 loyalty point per ₹100 on every delivered order and redeem points directly at checkout."
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-plum uppercase">
              <Gift className="h-3.5 w-3.5" />
              Available Balance
            </p>
            <p className="mt-2 font-serif text-4xl font-semibold text-aubergine">
              {loyalty.pointsBalance}
            </p>
            <p className="mt-1 text-xs text-charcoal/70">
              Worth ₹{loyalty.pointsBalance} off at checkout
            </p>
          </div>

          <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-plum uppercase">
              <Award className="h-3.5 w-3.5" />
              Membership Tier
            </p>
            <p className="mt-2 font-serif text-4xl font-semibold text-aubergine">
              {loyalty.tier}
            </p>
            <p className="mt-1 text-xs text-charcoal/70">
              {loyalty.nextTier
                ? `${loyalty.pointsToNextTier} more lifetime pts for ${loyalty.nextTier}`
                : "Top studio privilege tier unlocked"}
            </p>
          </div>

          <div className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] text-plum uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              Lifetime Summary
            </p>
            <p className="mt-2 font-serif text-4xl font-semibold text-aubergine">
              {loyalty.lifetimeEarned}
            </p>
            <p className="mt-1 text-xs text-charcoal/70">
              Total earned · {loyalty.lifetimeRedeemed} pts redeemed
            </p>
          </div>
        </div>

        <section className="rounded-3xl border border-blush/60 bg-peach/35 p-6">
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            How Points Work
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm text-charcoal/80">
            <li>
              • <strong>Earn:</strong> Receive 1 point per ₹100 of delivered merchandise value once your parcel is marked delivered.
            </li>
            <li>
              • <strong>Redeem:</strong> Once you reach {loyalty.minRedeemPoints} points, apply up to {loyalty.maxRedeemPercentOfSubtotal}% of your bag subtotal (1 point = ₹1) at checkout.
            </li>
            <li>
              • <strong>Protection:</strong> Redeemed points are automatically restored if a placed order is cancelled before shipment.
            </li>
          </ul>
          <Link
            href="/shop"
            className="mt-4 inline-flex items-center rounded-full bg-plum px-5 py-2 text-xs font-semibold text-ivory transition-colors hover:bg-aubergine"
          >
            Shop New Collection
          </Link>
        </section>

        <section className="rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs">
          <h2 className="font-serif text-2xl font-semibold text-aubergine">
            Points Activity Ledger
          </h2>
          {loyalty.transactions.length === 0 ? (
            <p className="mt-3 text-sm text-charcoal/70">
              No loyalty transactions yet. Complete your first delivery to start earning points.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-blush/45">
              {loyalty.transactions.map((tx) => (
                <li
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-aubergine">{tx.description}</p>
                    <p className="text-xs text-charcoal/65">
                      {new Date(tx.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                      {tx.orderNumber ? ` · Order ${tx.orderNumber}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={
                        tx.pointsDelta >= 0
                          ? "font-semibold text-plum"
                          : "font-semibold text-caramel"
                      }
                    >
                      {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                    </p>
                    <p className="text-[11px] text-charcoal/60">
                      Bal: {tx.balanceAfter}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AccountShell>
  );
}
