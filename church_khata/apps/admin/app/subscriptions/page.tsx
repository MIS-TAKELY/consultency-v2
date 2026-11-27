"use client";

import React, { useState, useEffect } from "react";
import { Card, Button, Badge, Modal, Input } from "@church-khata/ui";
import { CheckCircle2, CreditCard, ShieldCheck, Zap } from "lucide-react";
import { mockSubscriptionPlans, mockPlatformMetrics } from "../../lib/mock-admin-data";
import { adminApiClient } from "../../lib/api-client";

export default function SubscriptionsBillingPage() {
  const isMock = typeof process !== "undefined" && process.env.NEXT_PUBLIC_USE_MOCK === "true";
  const [plans, setPlans] = useState(
    mockSubscriptionPlans.map((p) => ({
      ...p,
      activeSubscribers: isMock && p.id === "plan-growth" ? 1 : 0,
    }))
  );
  const [totalMrr, setTotalMrr] = useState(() => (isMock ? mockPlatformMetrics.mrr : 0));
  const [activeSubscribersCount, setActiveSubscribersCount] = useState(() => (isMock ? 1 : 0));
  const [selectedPlan, setSelectedPlan] = useState<any | null>(null);
  const [editPrice, setEditPrice] = useState<number>(0);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    adminApiClient.subscriptions
      .getSubscriptions()
      .then((data: any) => {
        if (mounted && data) {
          if (Array.isArray(data.plans) && data.plans.length > 0) {
            setPlans(data.plans);
          }
          if (typeof data.totalMrr === "number") {
            setTotalMrr(data.totalMrr);
          }
          if (typeof data.activeSubscribersCount === "number") {
            setActiveSubscribersCount(data.activeSubscribersCount);
          }
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const handleOpenEdit = (plan: any) => {
    setSelectedPlan(plan);
    setEditPrice(plan.priceMonthly);
  };

  const handleSavePrice = () => {
    if (!selectedPlan) return;
    setPlans(
      plans.map((p) =>
        p.id === selectedPlan.id ? { ...p, priceMonthly: editPrice } : p
      )
    );
    const updatedTotal = plans.reduce(
      (acc, p) =>
        acc +
        (p.id === selectedPlan.id ? editPrice : p.priceMonthly) *
          (p.activeSubscribers || 0),
      0
    );
    setTotalMrr(updatedTotal);
    setSuccessToast(`Pricing updated for ${selectedPlan.name} to NPR ${editPrice.toLocaleString()}/mo.`);
    setSelectedPlan(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          SaaS Plans & Subscription Billing
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Configure tier pricing, member allotments, storage quotas, and monitor live revenue run rates.
        </p>
      </div>

      {successToast && (
        <div
          role="status"
          className="flex items-center justify-between p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200 text-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast(null)}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Revenue & Quota Banner */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <Card>
          <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Total Monthly MRR</span>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            NPR {totalMrr.toLocaleString()}
          </div>
          <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">Live active billing calculation</p>
        </Card>
        <Card>
          <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Active Paid Subscriptions</span>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {activeSubscribersCount} Churches
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">All accounts in good standing</p>
        </Card>
        <Card>
          <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Nepal Payment Gateways</span>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900 dark:text-white">eSewa &amp; Fonepay Direct</span>
            <Badge variant="success">Active</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Auto-renewal &amp; QR verification enabled</p>
        </Card>
      </div>

      {/* Plan Cards Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <Card
            key={plan.id}
            className={`flex flex-col justify-between p-6 ${
              plan.id === "plan-growth"
                ? "border-[#4F46E5] ring-2 ring-[#4F46E5]/20 dark:border-[#818CF8]"
                : ""
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                {plan.id === "plan-growth" && <Badge variant="default">Popular</Badge>}
              </div>

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                  {plan.currency} {plan.priceMonthly.toLocaleString()}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">/ month</span>
              </div>

              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Up to {plan.memberLimit.toLocaleString()} members &bull; {plan.branchLimit} branch{plan.branchLimit > 1 ? "es" : ""}
              </p>

              <div className="mt-2">
                <Badge variant="neutral" className="text-[11px] font-mono">
                  {plan.activeSubscribers || 0} active church{(plan.activeSubscribers || 0) === 1 ? "" : "es"}
                </Badge>
              </div>

              <hr className="my-6 border-slate-100 dark:border-[#1E202E]" />

              <div className="space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Included Features
                </span>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  {plan.features.map((feat: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-500 font-bold">✓</span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-8">
              <Button
                variant={plan.id === "plan-growth" ? "primary" : "outline"}
                className="w-full"
                onClick={() => handleOpenEdit(plan)}
              >
                Adjust Tier Pricing
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Edit Pricing Modal */}
      <Modal
        isOpen={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title={`Adjust Pricing — ${selectedPlan?.name}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedPlan(null)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSavePrice}>
              Save Pricing
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Monthly Subscription Price (NPR)"
            type="number"
            value={editPrice}
            onChange={(e) => setEditPrice(Number(e.target.value))}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Changes to this tier will apply to newly onboarded churches and upcoming billing cycles.
          </p>
        </div>
      </Modal>
    </div>
  );
}
