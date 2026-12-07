"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";
import type { ApiResponse } from "@/types";
import type { SerializedSaasPlan } from "@/types/saas";

export function PlatformPlansClient({
  initialPlans,
}: {
  initialPlans: SerializedSaasPlan[];
}) {
  const [plans, setPlans] = useState(initialPlans);
  const [savingCode, setSavingCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function updateLocalField(
    code: string,
    field: keyof SerializedSaasPlan["limits"] | "monthlyPriceInr",
    value: number | boolean,
  ) {
    setPlans((prev) =>
      prev.map((p) => {
        if (p.code !== code) return p;
        if (field === "monthlyPriceInr") {
          return { ...p, monthlyPriceInr: Number(value) };
        }
        return {
          ...p,
          limits: { ...p.limits, [field]: value },
        };
      }),
    );
  }

  async function savePlan(plan: SerializedSaasPlan) {
    setSavingCode(plan.code);
    setMessage(null);
    try {
      const res = await fetch("/api/platform/plans", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: plan.code,
          monthlyPriceInr: plan.monthlyPriceInr,
          limits: plan.limits,
        }),
      });
      const json = (await res.json()) as ApiResponse<{
        plan: SerializedSaasPlan;
      }>;
      if (res.ok && json.success) {
        setPlans((prev) =>
          prev.map((p) => (p.code === plan.code ? json.data.plan : p)),
        );
        setMessage(`Saved ${plan.code} limits.`);
      }
    } finally {
      setSavingCode(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-[0.14em] text-plum uppercase">
          Configurable SaaS Tiers
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-aubergine">
          Plans &amp; Feature Limits
        </h1>
        <p className="mt-1 text-sm text-charcoal/70">
          Configure catalogue, order, and audit limits enforced across client stores. Set 0 for unlimited capacity.
        </p>
      </div>

      {message ? (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.code}
            className="flex flex-col justify-between space-y-5 rounded-3xl border border-blush/60 bg-ivory p-6 shadow-2xs"
          >
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-plum uppercase">
                  {plan.code}
                </p>
                <h2 className="font-serif text-2xl font-semibold text-aubergine">
                  {plan.name}
                </h2>
                <p className="mt-1 text-xs text-charcoal/70">
                  {plan.description}
                </p>
                <p className="mt-2 font-serif text-xl font-semibold text-aubergine">
                  {formatINR(plan.monthlyPriceInr)} / month (reference)
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                <label className="block">
                  <span className="font-semibold text-charcoal/75">Max Products (0 = ∞)</span>
                  <input
                    type="number"
                    min={0}
                    value={plan.limits.maxProducts}
                    onChange={(e) =>
                      updateLocalField(plan.code, "maxProducts", Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-xl border border-blush/80 bg-white px-3 py-1.5 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-charcoal/75">Max Categories (0 = ∞)</span>
                  <input
                    type="number"
                    min={0}
                    value={plan.limits.maxCategories}
                    onChange={(e) =>
                      updateLocalField(plan.code, "maxCategories", Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-xl border border-blush/80 bg-white px-3 py-1.5 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-charcoal/75">Max Monthly Orders (0 = ∞)</span>
                  <input
                    type="number"
                    min={0}
                    value={plan.limits.maxMonthlyOrders}
                    onChange={(e) =>
                      updateLocalField(
                        plan.code,
                        "maxMonthlyOrders",
                        Number(e.target.value),
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-blush/80 bg-white px-3 py-1.5 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-charcoal/75">Audit Retention Days</span>
                  <input
                    type="number"
                    min={7}
                    value={plan.limits.auditLogRetentionDays}
                    onChange={(e) =>
                      updateLocalField(
                        plan.code,
                        "auditLogRetentionDays",
                        Number(e.target.value),
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-blush/80 bg-white px-3 py-1.5 text-sm"
                  />
                </label>
              </div>
            </div>

            <Button
              type="button"
              disabled={savingCode === plan.code}
              onClick={() => void savePlan(plan)}
            >
              {savingCode === plan.code ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save {plan.code} Limits</span>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
