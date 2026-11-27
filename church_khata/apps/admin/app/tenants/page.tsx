"use client";

import React, { useState, useEffect } from "react";
import { Table, Button, Badge, Modal, Input, Skeleton } from "@church-khata/ui";
import { Mail, CheckCircle2, AlertCircle, ArrowUpRight, Settings2 } from "lucide-react";
import { mockTenants, TenantRecord } from "../../lib/mock-admin-data";
import { adminApiClient, isMockEnabled, shouldStartInLoadingState } from "../../lib/api-client";
import { getTenantPortalUrl } from "../../lib/portal-url";
import { DenominationField } from "../../components/denomination-field";
import { OTHER_DENOMINATION } from "../../lib/denominations";

export default function TenantsManagementPage() {
  const isMock = isMockEnabled();
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [tenants, setTenants] = useState<TenantRecord[]>(() => (isMock ? mockTenants : []));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successNotification, setSuccessNotification] = useState<string | null>(null);
  const [errorNotification, setErrorNotification] = useState<string | null>(null);
  const [manageTenant, setManageTenant] = useState<TenantRecord | null>(null);
  const [pendingManageId, setPendingManageId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("manage");
  });

  useEffect(() => {
    let mounted = true;
    adminApiClient.tenants
      .getTenants()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setTenants(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!pendingManageId || tenants.length === 0) return;
    const target = tenants.find((t) => t.id === pendingManageId);
    if (target) {
      setManageTenant(target);
    }
    setPendingManageId(null);
  }, [pendingManageId, tenants]);

  const handleTenantUpdated = (updated: TenantRecord) => {
    setTenants((prev) =>
      prev.map((t) =>
        t.id === updated.id
          ? {
              ...t,
              ...updated,
            }
          : t
      )
    );
    setManageTenant((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
  };

  const handleTenantArchived = (id: string) => {
    setTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: "ARCHIVED" as const } : t))
    );
    setManageTenant((prev) => (prev && prev.id === id ? { ...prev, status: "ARCHIVED" } : prev));
  };

  const [formData, setFormData] = useState({
    name: "",
    denomination: "",
    contactEmail: "",
    contactPhone: "",
    subscriptionPlan: "STARTER" as const,
  });
  const [denominationChoice, setDenominationChoice] = useState("");

  const handleDenominationChoice = (choice: string) => {
    setDenominationChoice(choice);
    setFormData((prev) => ({
      ...prev,
      denomination: choice === OTHER_DENOMINATION ? "" : choice,
    }));
  };

  const handleAddTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    setIsSubmitting(true);
    setErrorNotification(null);
    setSuccessNotification(null);

    const generatedSlug = formData.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const contactEmail = formData.contactEmail || `pastor@${generatedSlug}.org.np`;

    try {
      const created = await adminApiClient.tenants.createTenant({
        name: formData.name.trim(),
        denomination: formData.denomination,
        contactEmail: formData.contactEmail,
        contactPhone: formData.contactPhone,
        subscriptionPlan: formData.subscriptionPlan,
      });

      const newTenant: TenantRecord = {
        id: created.id || `ten-${Date.now()}`,
        name: created.name || formData.name.trim(),
        slug: created.slug || generatedSlug,
        denomination: created.denomination || formData.denomination || "Independent",
        branchesCount: created.branchesCount ?? 1,
        totalMembers: created.totalMembers ?? 0,
        subscriptionPlan: (created.subscriptionPlan as any) || formData.subscriptionPlan,
        status: created.status || "ACTIVE",
        createdAt: created.createdAt || new Date().toISOString().split("T")[0],
        contactEmail: created.contactEmail || contactEmail,
        contactPhone: created.contactPhone ?? formData.contactPhone,
      };

      setTenants((prev) => [newTenant, ...prev]);
      if (created.emailSent === false) {
        setSuccessNotification(
          `Tenant "${newTenant.name}" provisioned, but SMTP credential delivery to ${created.emailRecipient || contactEmail} failed. Please verify SMTP settings.`
        );
      } else {
        setSuccessNotification(
          `Tenant "${newTenant.name}" successfully onboarded! Login credentials and dual-control PIN have been sent to ${created.emailRecipient || contactEmail} via SMTP.`
        );
      }
      setIsModalOpen(false);
      setDenominationChoice("");
      setFormData({
        name: "",
        denomination: "",
        contactEmail: "",
        contactPhone: "",
        subscriptionPlan: "STARTER",
      });
    } catch (err: any) {
      setErrorNotification(
        err?.message || `Failed to onboard tenant "${formData.name}". Please check the details and try again.`
      );
      setIsModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleStatus = async (id: string) => {
    const target = tenants.find((t) => t.id === id);
    if (!target) return;
    const nextStatus = target.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setErrorNotification(null);

    // Optimistic UI update
    setTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: nextStatus } : t))
    );

    try {
      await adminApiClient.tenants.updateTenantStatus(id, nextStatus);
      setSuccessNotification(
        `Tenant "${target.name}" status successfully updated to ${nextStatus}.`
      );
    } catch (err: any) {
      // Revert on failure
      setTenants((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: target.status } : t))
      );
      setErrorNotification(
        err?.message || `Failed to update status for "${target.name}".`
      );
    }
  };

  const handlePlanChange = async (
    id: string,
    newPlan: "STARTER" | "GROWTH" | "ENTERPRISE"
  ) => {
    const target = tenants.find((t) => t.id === id);
    if (!target) return;
    setErrorNotification(null);

    setTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, subscriptionPlan: newPlan } : t))
    );

    try {
      await adminApiClient.tenants.updateTenantPlan(id, newPlan);
      setSuccessNotification(
        `Subscription plan for "${target.name}" changed to ${newPlan}.`
      );
    } catch (err: any) {
      setTenants((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, subscriptionPlan: target.subscriptionPlan } : t
        )
      );
      setErrorNotification(
        err?.message || `Failed to change subscription plan for "${target.name}".`
      );
    }
  };

  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.denomination.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Tenant Churches
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage independent church customer accounts, branch allotments, and subscription states.
          </p>
        </div>
        <Button variant="primary" onClick={() => setIsModalOpen(true)}>
          + Onboard New Church
        </Button>
      </div>

      {/* Error Notification Banner */}
      {errorNotification && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200 text-sm shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-medium">{errorNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorNotification(null)}
            className="text-xs text-rose-700 hover:text-rose-900 dark:text-rose-300 hover:underline font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Success Notification Banner */}
      {successNotification && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200 text-sm shadow-sm"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-medium">{successNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessNotification(null)}
            className="text-xs text-emerald-700 hover:text-emerald-900 dark:text-emerald-300 hover:underline font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search */}
      <div className="flex items-center gap-4">
        <div className="w-full max-w-sm">
          <Input
            placeholder="Search by church name or denomination..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing {filteredTenants.length} of {tenants.length} churches
        </div>
      </div>

      {/* Tenants Table */}
      {isLoading ? (
        <div className="space-y-3 bg-white dark:bg-[#12131A] p-6 rounded-lg border border-border animate-pulse">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <Table
          data={filteredTenants}
          keyExtractor={(item) => item.id}
          columns={[
          {
            key: "name",
            header: "Church Name",
            render: (item) => (
              <div>
                <span className="font-semibold text-slate-900 dark:text-white block">
                  {item.name}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {item.slug}.churchkhata.org
                </span>
              </div>
            ),
          },
          {
            key: "denomination",
            header: "Denomination",
            render: (item) => <span className="text-xs">{item.denomination}</span>,
          },
          {
            key: "branchesCount",
            header: "Branches",
            align: "center",
            render: (item) => (
              <span className="font-mono font-semibold text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-[#181A24]">
                {item.branchesCount}
              </span>
            ),
          },
          {
            key: "totalMembers",
            header: "Congregants",
            align: "right",
            render: (item) => <span className="font-mono text-xs">{item.totalMembers.toLocaleString()}</span>,
          },
          {
            key: "subscriptionPlan",
            header: "Plan Tier",
            render: (item) => (
              <select
                value={item.subscriptionPlan}
                onChange={(e) =>
                  handlePlanChange(item.id, e.target.value as any)
                }
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                title="Change tenant subscription tier"
              >
                <option value="STARTER">STARTER</option>
                <option value="GROWTH">GROWTH</option>
                <option value="ENTERPRISE">ENTERPRISE</option>
              </select>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (item) => (
              <Badge
                variant={
                  item.status === "ACTIVE"
                    ? "success"
                    : item.status === "PENDING_APPROVAL"
                    ? "warning"
                    : item.status === "ARCHIVED"
                    ? "neutral"
                    : "danger"
                }
              >
                {item.status}
              </Badge>
            ),
          },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (item) => (
              <div className="flex items-center justify-end gap-2">
                <a
                  href={`/tenants/${item.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                  title={`Manage ${item.name}`}
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Manage
                </a>
                <a
                  href={getTenantPortalUrl(item.slug, (item as any).customDomain)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                  title={`Open ${item.name} portal in new tab`}
                >
                  <span>Portal</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
                <Button
                  size="sm"
                  variant={item.status === "ACTIVE" ? "danger" : "outline"}
                  onClick={() => toggleStatus(item.id)}
                >
                  {item.status === "ACTIVE" ? "Suspend" : "Activate"} {/* optional reason */}
                </Button>
              </div>
            ),
          },
        ]}
      />
      )}

      {/* Onboard Church Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => !isSubmitting && setIsModalOpen(false)}
        title="Onboard New Tenant Church"
        footer={
          <>
            <Button
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={
                isSubmitting ||
                !formData.name ||
                (denominationChoice === OTHER_DENOMINATION && !formData.denomination.trim())
              }
              onClick={handleAddTenant}
            >
              {isSubmitting ? "Onboarding & Dispatching..." : "Complete Onboarding"}
            </Button>
          </>
        }
      >
        <form onSubmit={handleAddTenant} className="space-y-4">
          <Input
            label="Church / Ministry Name"
            placeholder="e.g. Calvary Fellowship Kathmandu"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            disabled={isSubmitting}
          />
          <DenominationField
            choice={denominationChoice}
            customValue={formData.denomination}
            onChoiceChange={handleDenominationChoice}
            onCustomValueChange={(value) =>
              setFormData((prev) => ({ ...prev, denomination: value }))
            }
            disabled={isSubmitting}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Primary Contact Email"
              type="email"
              placeholder="pastor@church.org"
              value={formData.contactEmail}
              onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
              disabled={isSubmitting}
            />
            <Input
              label="Contact Phone (Nepal)"
              placeholder="+977-98..."
              value={formData.contactPhone}
              onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
              disabled={isSubmitting}
            />
          </div>

          {/* Automated SMTP Credentials Delivery Notice */}
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 p-3 text-xs dark:border-indigo-900/40 dark:bg-indigo-950/20">
            <div className="flex items-center gap-1.5 font-semibold text-[#4F46E5] dark:text-[#818CF8]">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>Automated SMTP Credentials Delivery</span>
            </div>
            <p className="mt-1 text-slate-600 dark:text-slate-300">
              No password entry required. Secure temporary credentials and a dual-control verifier PIN will be generated automatically and dispatched to the Primary Contact Email via Church Khata SMTP.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Subscription Plan Tier
            </label>
            <select
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:bg-[#12131A] dark:border-[#1E202E] dark:text-slate-100"
              value={formData.subscriptionPlan}
              onChange={(e) => setFormData({ ...formData, subscriptionPlan: e.target.value as any })}
              disabled={isSubmitting}
            >
              <option value="STARTER">Starter Plan (Up to 200 members, 1 branch)</option>
              <option value="GROWTH">Growth Plan (Up to 1,000 members, 5 branches)</option>
              <option value="ENTERPRISE">Denomination Enterprise (Unlimited)</option>
            </select>
          </div>
        </form>
      </Modal>

    </div>
  );
}

