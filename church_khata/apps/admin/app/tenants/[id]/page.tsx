"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Input,
  Modal,
  Skeleton,
  Tabs,
  cn,
} from "@church-khata/ui";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { adminApiClient, getMockTenantDetailSnapshot, isMockOrTest } from "../../../lib/api-client";
import {
  TenantBranchRecord,
  TenantDetail,
  TenantRecord,
  TenantUserRecord,
} from "../../../lib/mock-admin-data";

export type TenantDetailTabId = "overview" | "users" | "branches" | "audit" | "dangerzone";
type TabId = TenantDetailTabId;

export interface TenantDetailPageProps {
  params?: { id?: string };
  initialTab?: TenantDetailTabId;
}

const VALID_TABS: TenantDetailTabId[] = [
  "overview",
  "users",
  "branches",
  "audit",
  "dangerzone",
];

interface BranchFormState {
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  pastorName: string;
  pastorEmail: string;
  parentBranchId: string;
}

const EMPTY_BRANCH_FORM: BranchFormState = {
  name: "",
  code: "",
  city: "",
  address: "",
  phone: "",
  email: "",
  pastorName: "",
  pastorEmail: "",
  parentBranchId: "",
};

interface NotificationState {
  type: "success" | "error";
  message: string;
}

const STAFF_ROLES = ["PASTOR", "CHURCH_HEAD", "BRANCH_HEAD", "TREASURER"] as const;

function statusVariant(status: string) {
  if (status === "ACTIVE") return "success" as const;
  if (status === "PENDING_APPROVAL") return "warning" as const;
  if (status === "ARCHIVED") return "neutral" as const;
  return "danger" as const;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function formatDate(value: string | null | undefined) {
  if (!value) return "No sessions yet";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

export default function TenantDetailPage(props: any) {
  const { params, initialTab } = (props || {}) as TenantDetailPageProps;
  const tenantId = params?.id || "";
  const resolvedInitialTab: TabId =
    initialTab && VALID_TABS.includes(initialTab) ? initialTab : "overview";

  const [activeTab, setActiveTab] = useState<TabId>(resolvedInitialTab);
  const [detail, setDetail] = useState<TenantDetail | null>(() => {
    if (!tenantId) return null;
    if (isMockOrTest()) {
      try {
        return getMockTenantDetailSnapshot(tenantId);
      } catch {
        return null;
      }
    }
    return null;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState<NotificationState | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [profileForm, setProfileForm] = useState({
    name: "",
    denomination: "",
    contactEmail: "",
    contactPhone: "",
    customDomain: "",
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [staffForm, setStaffForm] = useState({
    name: "",
    email: "",
    role: "TREASURER",
  });
  const [isAddingStaff, setIsAddingStaff] = useState(false);

  const [branchForm, setBranchForm] = useState<BranchFormState>(EMPTY_BRANCH_FORM);
  const [isAddingBranch, setIsAddingBranch] = useState(false);
  const [branchError, setBranchError] = useState<string | null>(null);
  const isAddingBranchRef = useRef(false);

  const [isAddBranchModalOpen, setIsAddBranchModalOpen] = useState(false);
  const [quickAddForm, setQuickAddForm] = useState<BranchFormState>(EMPTY_BRANCH_FORM);
  const [showQuickAddOptional, setShowQuickAddOptional] = useState(false);
  const [modalBranchError, setModalBranchError] = useState<string | null>(null);

  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editBranchForm, setEditBranchForm] = useState<BranchFormState>(EMPTY_BRANCH_FORM);
  const [isUpdatingBranch, setIsUpdatingBranch] = useState(false);
  const [editBranchError, setEditBranchError] = useState<string | null>(null);
  const isUpdatingBranchRef = useRef(false);

  const [togglingBranchId, setTogglingBranchId] = useState<string | null>(null);
  const togglingBranchIdRef = useRef<string | null>(null);

  const [archiveConfirm, setArchiveConfirm] = useState("");
  const [isArchiving, setIsArchiving] = useState(false);

  const archiveConfirmMatchesSlug =
    !!detail && archiveConfirm.trim().toLowerCase() === detail.slug.trim().toLowerCase();

  const loadDetail = useCallback(
    async (showSpinner = true) => {
      if (!tenantId) return;
      if (showSpinner) setIsLoading(true);
      try {
        const data = await adminApiClient.tenants.getTenant(tenantId);
        setDetail(data);
        setProfileForm({
          name: data.name || "",
          denomination: data.denomination || "",
          contactEmail: data.contactEmail || "",
          contactPhone: data.contactPhone || "",
          customDomain: data.customDomain || "",
        });
      } catch (err: any) {
        setNotification({
          type: "error",
          message: err?.message || "Could not load church administration details.",
        });
      } finally {
        if (showSpinner) setIsLoading(false);
      }
    },
    [tenantId]
  );

  useEffect(() => {
    if (!tenantId) return;
    setActiveTab(resolvedInitialTab);
    setNotification(null);
    setArchiveConfirm("");
    setStaffForm({ name: "", email: "", role: "TREASURER" });
    setBranchForm(EMPTY_BRANCH_FORM);
    setBranchError(null);
    setIsAddBranchModalOpen(false);
    setQuickAddForm(EMPTY_BRANCH_FORM);
    setShowQuickAddOptional(false);
    setModalBranchError(null);
    setEditingBranchId(null);
    setEditBranchForm(EMPTY_BRANCH_FORM);
    setEditBranchError(null);
    isAddingBranchRef.current = false;
    isUpdatingBranchRef.current = false;
    togglingBranchIdRef.current = null;
    void loadDetail(true);
  }, [tenantId, resolvedInitialTab, loadDetail]);

  const users = detail?.users || [];
  const branches = detail?.branches || [];
  const activeSessions = useMemo(
    () => users.reduce((sum: number, user: any) => sum + (user.sessionsCount || 0), 0),
    [users]
  );

  const tenant = detail
    ? ({
        id: detail.id,
        name: detail.name,
        slug: detail.slug,
        subscriptionPlan: detail.subscriptionPlan,
        status: detail.status,
      } as TenantRecord)
    : null;

  const notifyError = (err: any, fallback: string) => {
    setNotification({
      type: "error",
      message: err?.message || fallback,
    });
  };

  const notifyCredentialResult = (
    result: { emailSent?: boolean; error?: string },
    successMessage: string,
    deliveryLabel: string
  ) => {
    if (result.emailSent === false) {
      setNotification({
        type: "error",
        message: `${deliveryLabel} completed, but the email could not be delivered${
          result.error ? `: ${result.error}` : ""
        }. Check SMTP settings and try again.`,
      });
      return;
    }
    setNotification({ type: "success", message: successMessage });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !profileForm.name.trim()) return;
    setIsSavingProfile(true);
    setNotification(null);
    try {
      await adminApiClient.tenants.updateTenantProfile(tenant.id, profileForm);
      setNotification({ type: "success", message: "Church profile updated." });
      await loadDetail(false);
      // onTenantUpdated?.({ ...tenant, ...profileForm });
    } catch (err: any) {
      notifyError(err, "Could not update church profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePlanChange = async (plan: "STARTER" | "GROWTH" | "ENTERPRISE") => {
    if (!tenant || !detail) return;
    setBusyKey("plan");
    setNotification(null);
    try {
      await adminApiClient.tenants.updateTenantPlan(tenant.id, plan);
      setDetail({ ...detail, subscriptionPlan: plan });
      setNotification({ type: "success", message: `Subscription plan changed to ${plan}.` });
      // onTenantUpdated?.({ ...tenant, subscriptionPlan: plan });
    } catch (err: any) {
      notifyError(err, "Could not change the subscription plan.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleStatusToggle = async () => {
    if (!tenant || !detail) return;
    const nextStatus = detail.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusyKey("status");
    setNotification(null);
    try {
      await adminApiClient.tenants.updateTenantStatus(tenant.id, nextStatus);
      setDetail({ ...detail, status: nextStatus });
      setNotification({
        type: "success",
        message:
          nextStatus === "ACTIVE"
            ? "Church restored to active service."
            : "Church suspended. Staff sign-in is blocked.",
      });
      // onTenantUpdated?.({ ...tenant, status: nextStatus });
    } catch (err: any) {
      notifyError(err, "Could not update the church status.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetPassword = async (user: TenantUserRecord) => {
    if (!tenant) return;
    setBusyKey(`password-${user.id}`);
    setNotification(null);
    try {
      const result = await adminApiClient.tenants.resetUserPassword(tenant.id, user.id);
      notifyCredentialResult(
        result,
        `A temporary password was emailed to ${result.email || user.email}. Existing sessions were signed out.`,
        "Password reset"
      );
      await loadDetail(false);
    } catch (err: any) {
      notifyError(err, `Could not reset the password for ${user.name}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetPin = async (user: TenantUserRecord) => {
    if (!tenant) return;
    setBusyKey(`pin-${user.id}`);
    setNotification(null);
    try {
      const result = await adminApiClient.tenants.resetUserPin(tenant.id, user.id);
      notifyCredentialResult(
        result,
        `A new Counter 2 PIN was emailed to ${result.email || user.email}.`,
        "PIN reset"
      );
      await loadDetail(false);
    } catch (err: any) {
      notifyError(err, `Could not reset the Counter 2 PIN for ${user.name}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevokeUserSessions = async (user: TenantUserRecord) => {
    if (!tenant) return;
    setBusyKey(`sessions-${user.id}`);
    setNotification(null);
    try {
      const result = await adminApiClient.tenants.revokeUserSessions(tenant.id, user.id);
      setNotification({
        type: "success",
        message: `${result.revoked ?? 0} active session(s) revoked for ${user.name}.`,
      });
      await loadDetail(false);
    } catch (err: any) {
      notifyError(err, `Could not revoke sessions for ${user.name}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!tenant) return;
    setBusyKey("sessions-all");
    setNotification(null);
    try {
      const result = await adminApiClient.tenants.revokeTenantSessions(tenant.id);
      setNotification({
        type: "success",
        message: `${result.revoked ?? 0} active session(s) revoked across this church.`,
      });
      await loadDetail(false);
    } catch (err: any) {
      notifyError(err, "Could not revoke church sessions.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !staffForm.name.trim() || !staffForm.email.trim()) return;
    setIsAddingStaff(true);
    setNotification(null);
    try {
      const result = await adminApiClient.tenants.createTenantUser(tenant.id, staffForm);
      notifyCredentialResult(
        result,
        `Staff account created for ${result.email}. Temporary password and PIN were emailed.`,
        "Staff creation"
      );
      setStaffForm({ name: "", email: "", role: "TREASURER" });
      await loadDetail(false);
    } catch (err: any) {
      notifyError(err, "Could not create the staff account.");
    } finally {
      setIsAddingStaff(false);
    }
  };

  const submitCreateBranch = async (
    form: BranchFormState,
    source: "inline" | "modal"
  ) => {
    if (!tenant || isAddingBranchRef.current || isAddingBranch) return;
    if (source === "modal") {
      setModalBranchError(null);
    } else {
      setBranchError(null);
    }
    setNotification(null);

    const trimmedName = form.name.trim();
    const trimmedCity = form.city.trim();
    if (!trimmedName || !trimmedCity) {
      const msg = "Branch name and city are required.";
      if (source === "modal") {
        setModalBranchError(msg);
      } else {
        setBranchError(msg);
      }
      return;
    }

    isAddingBranchRef.current = true;
    setIsAddingBranch(true);
    try {
      const created = await adminApiClient.tenants.createTenantBranch(tenant.id, {
        name: trimmedName,
        code: form.code.trim() || undefined,
        city: trimmedCity,
        address: form.address.trim() || undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        pastorName: form.pastorName.trim() || undefined,
        pastorEmail: form.pastorEmail.trim() || undefined,
        parentBranchId: form.parentBranchId || undefined,
      });
      const branchLabel = form.parentBranchId
        ? `छोरी मण्डली "${trimmedName}"`
        : `Branch "${trimmedName}"`;
      const emailedTo = created.emailRecipient || form.pastorEmail.trim();
      const emailNote = !form.pastorEmail.trim()
        ? ""
        : created.emailSent
          ? ` Login ID and temporary password were emailed to ${emailedTo}.`
          : ` The pastor login was created for ${emailedTo}, but the email could not be sent — check the SMTP settings.`;
      setNotification({
        type: "success",
        message: `${branchLabel} added to this church.${emailNote}`,
      });
      if (source === "modal") {
        setQuickAddForm(EMPTY_BRANCH_FORM);
        setShowQuickAddOptional(false);
        setModalBranchError(null);
        setIsAddBranchModalOpen(false);
      } else {
        setBranchForm(EMPTY_BRANCH_FORM);
        setBranchError(null);
      }
      await loadDetail(false);
    } catch (err: any) {
      const msg = err?.message || "Could not add the branch.";
      if (source === "modal") {
        setModalBranchError(msg);
      } else {
        setBranchError(msg);
      }
    } finally {
      isAddingBranchRef.current = false;
      setIsAddingBranch(false);
    }
  };

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCreateBranch(branchForm, "inline");
  };

  const openQuickAddModal = () => {
    if (isAddingBranchRef.current || isAddingBranch) return;
    setQuickAddForm(EMPTY_BRANCH_FORM);
    setShowQuickAddOptional(false);
    setModalBranchError(null);
    setIsAddBranchModalOpen(true);
  };

  const closeQuickAddModal = () => {
    if (isAddingBranchRef.current || isAddingBranch) return;
    setIsAddBranchModalOpen(false);
    setModalBranchError(null);
    setShowQuickAddOptional(false);
  };

  const handleQuickAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCreateBranch(quickAddForm, "modal");
  };

  const startEditBranch = (branch: TenantBranchRecord) => {
    if (
      isUpdatingBranchRef.current ||
      isUpdatingBranch ||
      Boolean(togglingBranchIdRef.current)
    ) {
      return;
    }
    setEditBranchError(null);
    setEditingBranchId(branch.id);
    setEditBranchForm({
      name: branch.name || "",
      code: branch.code || "",
      city: branch.city || "",
      address: branch.address || "",
      phone: branch.phone || "",
      email: branch.email || "",
      pastorName: "",
      pastorEmail: "",
      parentBranchId: branch.parentBranchId || "",
    });
  };

  const cancelEditBranch = () => {
    if (isUpdatingBranchRef.current || isUpdatingBranch) return;
    setEditingBranchId(null);
    setEditBranchError(null);
  };

  const handleUpdateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant || !editingBranchId || isUpdatingBranchRef.current || isUpdatingBranch) {
      return;
    }
    setEditBranchError(null);

    const trimmedName = editBranchForm.name.trim();
    const trimmedCity = editBranchForm.city.trim();
    if (!trimmedName || !trimmedCity) {
      setEditBranchError("Branch name and city are required.");
      return;
    }

    const targetBranch = branches.find((b) => b.id === editingBranchId);
    const hasChildren = branches.some((c) => c.parentBranchId === editingBranchId);
    const isMainLocked = Boolean(targetBranch?.isMainBranch);

    isUpdatingBranchRef.current = true;
    setIsUpdatingBranch(true);
    try {
      await adminApiClient.tenants.updateTenantBranch(tenant.id, editingBranchId, {
        name: trimmedName,
        code: editBranchForm.code.trim() || undefined,
        city: trimmedCity,
        address: editBranchForm.address.trim() || null,
        phone: editBranchForm.phone.trim() || null,
        email: editBranchForm.email.trim() || null,
        ...(isMainLocked || hasChildren
          ? {}
          : {
              parentBranchId: editBranchForm.parentBranchId || null,
              ...(editBranchForm.parentBranchId ? { isMainBranch: false } : {}),
            }),
      });
      setNotification({
        type: "success",
        message: `Branch "${trimmedName}" updated successfully.`,
      });
      setEditingBranchId(null);
      setEditBranchError(null);
      await loadDetail(false);
    } catch (err: any) {
      setEditBranchError(err?.message || "Could not update the branch.");
    } finally {
      isUpdatingBranchRef.current = false;
      setIsUpdatingBranch(false);
    }
  };

  const handleToggleBranchActive = async (branch: TenantBranchRecord) => {
    if (!tenant || togglingBranchIdRef.current || isUpdatingBranchRef.current) return;
    const nextActive = branch.isActive === false;
    togglingBranchIdRef.current = branch.id;
    setTogglingBranchId(branch.id);
    setNotification(null);
    try {
      await adminApiClient.tenants.updateTenantBranch(tenant.id, branch.id, {
        isActive: nextActive,
      });
      setNotification({
        type: "success",
        message: `Branch "${branch.name}" ${nextActive ? "activated" : "deactivated"}.`,
      });
      await loadDetail(false);
    } catch (err: any) {
      notifyError(err, "Could not update branch status.");
    } finally {
      togglingBranchIdRef.current = null;
      setTogglingBranchId(null);
    }
  };

  const handleArchive = async () => {
    if (!tenant || !detail) return;
    if (archiveConfirm.trim().toLowerCase() !== detail.name.trim().toLowerCase()) return;
    setIsArchiving(true);
    setNotification(null);
    try {
      await adminApiClient.tenants.deleteTenant(tenant.id);
      if (typeof window !== "undefined") {
        window.location.href = "/tenants";
      }
    } catch (err: any) {
      notifyError(err, "Could not archive the church.");
      setIsArchiving(false);
    }
  };

  const handleRestore = async () => {
    if (!tenant) return;
    setBusyKey("restore");
    setNotification(null);
    try {
      await adminApiClient.tenants.updateTenantStatus(tenant.id, "ACTIVE");
      setNotification({ type: "success", message: "Church restored to active service." });
      await loadDetail(false);
      // onTenantUpdated?.({ ...tenant, status: "ACTIVE" });
    } catch (err: any) {
      notifyError(err, "Could not restore the church.");
    } finally {
      setBusyKey(null);
    }
  };

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "users", label: "Users", count: users.length },
    { id: "branches", label: "Branches", count: branches.length },
    { id: "audit", label: "Audit" },
    { id: "dangerzone", label: "Danger Zone" },
  ];

  const showSkeleton = isLoading || (!detail && !notification);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {detail ? detail.name : "Manage Church"}
          </h1>
          {detail && (
            <p className="text-xs text-muted-foreground">
              {detail.slug}.churchkhata.org • {detail.subscriptionPlan} plan
            </p>
          )}
        </div>
        <a
          href="/tenants"
          className="text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#818CF8]"
        >
          ← Back to tenants
        </a>
      </div>
      {notification && (
        <div
          role={notification.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`mb-4 flex items-start justify-between gap-3 rounded-xl border p-3 text-xs ${
            notification.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
          }`}
        >
          <div className="flex items-start gap-2">
            {notification.type === "error" ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="font-medium leading-relaxed">{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="shrink-0 text-[11px] font-semibold underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <Tabs tabs={tabs} activeTab={activeTab} onChange={(id) => setActiveTab(id as TabId)} />

      {showSkeleton ? (
        <div className="mt-5 space-y-3" aria-label="Loading church details">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : !detail ? (
        <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center">
          <p className="text-sm font-semibold text-foreground">Church details unavailable</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Close this panel and try again, or check that the API is running.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => loadDetail(true)}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </Button>
        </div>
      ) : (
        <div className="mt-5">
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <SummaryTile label="Members" value={detail.totalMembers.toLocaleString()} icon={Users} />
                <SummaryTile label="Branches" value={String(branches.length)} icon={Building2} />
                <SummaryTile label="Staff" value={String(users.length)} icon={ShieldCheck} />
                <SummaryTile label="Sessions" value={String(activeSessions)} icon={KeyRound} />
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/30 p-3">
                <Badge variant={statusVariant(detail.status)}>{detail.status}</Badge>
                <span className="text-xs text-muted-foreground">
                  Onboarded {detail.createdAt}
                </span>
                <span className="text-xs text-muted-foreground">•</span>
                <span className="text-xs text-muted-foreground">
                  {detail.contactEmail || "No contact email on file"}
                </span>
                <a
                  href={`http://${detail.slug}.localhost:3002/login`}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#818CF8]"
                >
                  Open church portal
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <SectionHeading
                  title="Church profile"
                  description="Update the organization identity and the contact details used for credential delivery."
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Church name"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    required
                    disabled={isSavingProfile}
                  />
                  <Input
                    label="Denomination"
                    value={profileForm.denomination}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, denomination: e.target.value })
                    }
                    disabled={isSavingProfile}
                  />
                  <Input
                    label="Contact email"
                    type="email"
                    value={profileForm.contactEmail}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, contactEmail: e.target.value })
                    }
                    helperText="Password and PIN reset emails go to staff addresses, not this inbox."
                    disabled={isSavingProfile}
                  />
                  <Input
                    label="Contact phone"
                    value={profileForm.contactPhone}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, contactPhone: e.target.value })
                    }
                    placeholder="+977-98..."
                    disabled={isSavingProfile}
                  />
                  <Input
                    label="Custom domain"
                    value={profileForm.customDomain}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, customDomain: e.target.value })
                    }
                    placeholder="grace.churchkhata.org"
                    disabled={isSavingProfile}
                  />
                  <Input
                    label="Tenant slug"
                    value={detail.slug}
                    readOnly
                    disabled
                    helperText="Slug changes are not supported from the admin console."
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isSavingProfile || !profileForm.name.trim()}
                  >
                    {isSavingProfile ? "Saving..." : "Save profile"}
                  </Button>
                </div>
              </form>

              <div className="space-y-4 rounded-xl border border-border p-4">
                <SectionHeading
                  title="Subscription & access state"
                  description="Change the plan tier or suspend sign-in without deleting any records."
                />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="w-full sm:max-w-xs">
                    <label
                      htmlFor="tenant-plan-select"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      Subscription plan
                    </label>
                    <select
                      id="tenant-plan-select"
                      value={detail.subscriptionPlan}
                      onChange={(e) => handlePlanChange(e.target.value as any)}
                      disabled={busyKey === "plan"}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
                    >
                      <option value="STARTER">STARTER — up to 200 members (NPR 3,500/mo)</option>
                      <option value="GROWTH">GROWTH — up to 1,000 members (NPR 9,500/mo)</option>
                      <option value="ENTERPRISE">ENTERPRISE — unlimited (NPR 25,000/mo)</option>
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant={detail.status === "ACTIVE" ? "danger" : "primary"}
                      size="sm"
                      onClick={handleStatusToggle}
                      disabled={busyKey === "status"}
                    >
                      {busyKey === "status"
                        ? "Updating..."
                        : detail.status === "ACTIVE"
                        ? "Suspend church"
                        : "Activate church"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleRevokeAllSessions}
                      disabled={busyKey === "sessions-all" || activeSessions === 0}
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      {busyKey === "sessions-all" ? "Revoking..." : "Revoke all sessions"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "users" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <SectionHeading
                  title="Staff accounts"
                  description="Reset credentials by email, revoke sessions, or add a new staff member."
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRevokeAllSessions}
                  disabled={busyKey === "sessions-all" || activeSessions === 0}
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  {busyKey === "sessions-all" ? "Revoking..." : "Revoke all church sessions"}
                </Button>
              </div>

              <div className="space-y-3">
                {users.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    No staff accounts found for this church yet.
                  </div>
                ) : (
                  users.map((user: any) => {
                    const isBusy =
                      busyKey === `password-${user.id}` ||
                      busyKey === `pin-${user.id}` ||
                      busyKey === `sessions-${user.id}`;
                    return (
                      <div
                        key={user.id}
                        className="rounded-xl border border-border p-3.5 space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-[#4F46E5] dark:bg-indigo-950/40 dark:text-[#818CF8]">
                            {initials(user.name) || "U"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-sm font-semibold text-foreground">
                                {user.name}
                              </span>
                              <Badge variant="secondary">{user.role}</Badge>
                              <Badge variant={user.pinConfigured ? "success" : "warning"}>
                                {user.pinConfigured ? "PIN set" : "PIN missing"}
                              </Badge>
                              {user.needsPasswordChange && (
                                <Badge variant="info">Password change pending</Badge>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {user.email}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {user.sessionsCount} active session
                              {user.sessionsCount === 1 ? "" : "s"} • Last active{" "}
                              {formatDate(user.lastSessionAt)}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleResetPassword(user)}
                            disabled={isBusy}
                            title={`Email a temporary password to ${user.email}`}
                          >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            {busyKey === `password-${user.id}` ? "Sending..." : "Reset password"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleResetPin(user)}
                            disabled={isBusy}
                            title={`Email a new Counter 2 PIN to ${user.email}`}
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                            {busyKey === `pin-${user.id}` ? "Sending..." : "Reset PIN"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRevokeUserSessions(user)}
                            disabled={isBusy || user.sessionsCount === 0}
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            {busyKey === `sessions-${user.id}` ? "Revoking..." : "Revoke sessions"}
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleAddStaff}
                className="space-y-4 rounded-xl border border-border p-4"
              >
                <SectionHeading
                  title="Add staff account"
                  description="A temporary password and dual-control PIN are generated and emailed automatically."
                />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Full name"
                    value={staffForm.name}
                    onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                    placeholder="e.g. Anisha Gurung"
                    required
                    disabled={isAddingStaff}
                  />
                  <Input
                    label="Email address"
                    type="email"
                    value={staffForm.email}
                    onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                    placeholder="treasurer@church.org.np"
                    required
                    disabled={isAddingStaff}
                  />
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="staff-role-select"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      Role
                    </label>
                    <select
                      id="staff-role-select"
                      value={staffForm.role}
                      onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                      disabled={isAddingStaff}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
                    >
                      {STAFF_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {role.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={
                      isAddingStaff || !staffForm.name.trim() || !staffForm.email.trim()
                    }
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    {isAddingStaff ? "Creating & emailing..." : "Create staff account"}
                  </Button>
                </div>
              </form>
            </div>
          )}

          {activeTab === "branches" && (() => {
            const eligibleParentBranches = branches.filter(
              (b: any) => !b.parentBranchId && b.isActive !== false
            );
            const parents = branches.filter((b: any) => !b.parentBranchId);
            const parentIds = new Set(parents.map((p: any) => p.id));
            const orphanChildren = branches.filter(
              (b: any) => Boolean(b.parentBranchId) && !parentIds.has(b.parentBranchId)
            );

            const renderInlineEditForm = (branch: TenantBranchRecord) => {
              if (editingBranchId !== branch.id) return null;
              const hasChildren = branches.some((c: any) => c.parentBranchId === branch.id);
              const isMainLocked = Boolean(branch.isMainBranch);
              const eligibleEditParents = branches.filter(
                (p: any) =>
                  !p.parentBranchId &&
                  p.id !== branch.id &&
                  (p.isActive !== false || p.id === branch.parentBranchId)
              );

              return (
                <form
                  onSubmit={handleUpdateBranch}
                  className="mt-3 space-y-3 border-t border-border pt-3"
                >
                  {editBranchError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{editBranchError}</span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`edit-branch-parent-${branch.id}`}
                      className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      Re-parent / Hierarchy
                    </label>
                    <select
                      id={`edit-branch-parent-${branch.id}`}
                      value={editBranchForm.parentBranchId}
                      disabled={hasChildren || isMainLocked || isUpdatingBranch}
                      onChange={(e) =>
                        setEditBranchForm((prev) => ({
                          ...prev,
                          parentBranchId: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
                    >
                      <option value="">None (Top-Level मुख्य मण्डली / Main Branch)</option>
                      {eligibleEditParents.map((p: any) => (
                        <option key={p.id} value={p.id}>
                          छोरी मण्डली under: {p.name} ({p.code})
                        </option>
                      ))}
                    </select>
                    {hasChildren && (
                      <p className="text-[11px] text-muted-foreground">
                        Branches with existing छोरी मण्डली cannot become sub-branches (1-level hierarchy limit).
                      </p>
                    )}
                    {!hasChildren && isMainLocked && (
                      <p className="text-[11px] text-muted-foreground">
                        मुख्य मण्डली (Main Branch) cannot be assigned as a sub-branch.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      label="Name *"
                      value={editBranchForm.name}
                      onChange={(e) =>
                        setEditBranchForm((prev) => ({ ...prev, name: e.target.value }))
                      }
                      required
                      disabled={isUpdatingBranch}
                    />
                    <Input
                      label="City *"
                      value={editBranchForm.city}
                      onChange={(e) =>
                        setEditBranchForm((prev) => ({ ...prev, city: e.target.value }))
                      }
                      required
                      disabled={isUpdatingBranch}
                    />
                    <Input
                      label="Code"
                      value={editBranchForm.code}
                      onChange={(e) =>
                        setEditBranchForm((prev) => ({ ...prev, code: e.target.value }))
                      }
                      disabled={isUpdatingBranch}
                    />
                    <Input
                      label="Address"
                      value={editBranchForm.address}
                      onChange={(e) =>
                        setEditBranchForm((prev) => ({ ...prev, address: e.target.value }))
                      }
                      disabled={isUpdatingBranch}
                    />
                    <Input
                      label="Phone"
                      value={editBranchForm.phone}
                      onChange={(e) =>
                        setEditBranchForm((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      disabled={isUpdatingBranch}
                    />
                    <Input
                      label="Email"
                      type="email"
                      value={editBranchForm.email}
                      onChange={(e) =>
                        setEditBranchForm((prev) => ({ ...prev, email: e.target.value }))
                      }
                      disabled={isUpdatingBranch}
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={cancelEditBranch}
                      disabled={isUpdatingBranch}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={isUpdatingBranch}>
                      {isUpdatingBranch ? "Saving..." : "Save Branch"}
                    </Button>
                  </div>
                </form>
              );
            };

            const renderBranchCard = (
              branch: TenantBranchRecord,
              resolvedParentName?: string,
              isChildCard = false
            ) => {
              const subBranches = branches.filter((b: any) => b.parentBranchId === branch.id);
              const parentName =
                resolvedParentName ||
                branch.parentBranchName ||
                branches.find((b: any) => b.id === branch.parentBranchId)?.name;

              return (
                <div
                  key={branch.id}
                  className={cn(
                    "space-y-2 rounded-xl border border-border p-3.5 transition-all",
                    isChildCard && "ml-4 sm:ml-8 border-l-4 border-l-indigo-500 bg-muted/20"
                  )}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-[#181A24]">
                        <Building2 className="h-4 w-4 text-[#4F46E5] dark:text-[#818CF8]" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isChildCard && (
                            <span className="text-xs text-muted-foreground">↳</span>
                          )}
                          <span className="text-sm font-semibold text-foreground">
                            {branch.name}
                          </span>
                          <Badge variant="secondary">{branch.code}</Badge>
                          {branch.isMainBranch && <Badge variant="info">मुख्य मण्डली (Main)</Badge>}
                          {branch.parentBranchId && (
                            <Badge
                              variant="outline"
                              className="border-indigo-300 bg-indigo-50/60 text-[10px] text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-400"
                            >
                              {`छोरी मण्डली of ${parentName || "Parent"}`}
                            </Badge>
                          )}
                          {!branch.parentBranchId && subBranches.length > 0 && (
                            <Badge variant="secondary" className="text-[10px]">
                              {`${subBranches.length} छोरी मण्डली`}
                            </Badge>
                          )}
                          {branch.isActive === false && <Badge variant="danger">Inactive</Badge>}
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          {branch.city}
                          {branch.address ? ` • ${branch.address}` : ""}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" aria-hidden="true" />
                            {branch.phone || "No phone"}
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3 w-3" aria-hidden="true" />
                            {branch.email || "No email"}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isUpdatingBranch || Boolean(togglingBranchId)}
                        onClick={() => startEditBranch(branch)}
                        className="h-7 px-2 text-[11px]"
                      >
                        Edit / Re-parent
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={Boolean(togglingBranchId) || isUpdatingBranch}
                        onClick={() => void handleToggleBranchActive(branch)}
                        className="h-7 px-2 text-[11px]"
                      >
                        {togglingBranchId === branch.id
                          ? "Updating..."
                          : branch.isActive === false
                          ? "Activate"
                          : "Deactivate"}
                      </Button>
                    </div>
                  </div>

                  {renderInlineEditForm(branch)}
                </div>
              );
            };

            return (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <SectionHeading
                  title="Physical branches"
                  description="Branch records are used for attendance, finance silos, and member assignment."
                />
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={openQuickAddModal}
                  disabled={isAddingBranch}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>+ Add Branch / छोरी मण्डली</span>
                </Button>
              </div>

              <div className="space-y-3">
                {branches.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    No branches recorded for this church.
                  </div>
                ) : (
                  <>
                    {parents.map((parent: TenantBranchRecord) => {
                      const children = branches.filter(
                        (c: any) => c.parentBranchId === parent.id
                      );
                      return (
                        <div key={parent.id} className="space-y-2">
                          {renderBranchCard(parent, undefined, false)}
                          {children.map((child: TenantBranchRecord) =>
                            renderBranchCard(child, parent.name, true)
                          )}
                        </div>
                      );
                    })}
                    {orphanChildren.map((orphan: TenantBranchRecord) =>
                      renderBranchCard(orphan, orphan.parentBranchName || undefined, true)
                    )}
                  </>
                )}
              </div>

              <form
                onSubmit={handleAddBranch}
                className="space-y-4 rounded-xl border border-border p-4"
              >
                <SectionHeading
                  title="Add branch / छोरी मण्डली"
                  description="Create a new physical location or छोरी मण्डली (Daughter Church) under this church tenant."
                />
                {branchError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{branchError}</span>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="branch-parent-select"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      Branch Hierarchy / छोरी मण्डली (Chori Mandali)
                    </label>
                    <select
                      id="branch-parent-select"
                      value={branchForm.parentBranchId}
                      onChange={(e) => setBranchForm({ ...branchForm, parentBranchId: e.target.value })}
                      disabled={isAddingBranch}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
                    >
                      <option value="">None (मुख्य मण्डली / Main Branch)</option>
                      {eligibleParentBranches.map((b: any) => (
                        <option key={b.id} value={b.id}>
                          छोरी मण्डली (Chori Mandali) under: {b.name} ({b.code}){b.isMainBranch ? " — मुख्य मण्डली" : ""}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Choose an existing main branch to add this as a छोरी मण्डली (Daughter Church). Note: A छोरी मण्डली cannot have its own छोरी मण्डली.
                    </p>
                  </div>
                  <Input
                    label="Branch name"
                    value={branchForm.name}
                    onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                    placeholder="e.g. Pokhara Campus"
                    required
                    disabled={isAddingBranch}
                  />
                  <Input
                    label="Branch code"
                    value={branchForm.code}
                    onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                    placeholder="Auto-generated if blank"
                    disabled={isAddingBranch}
                  />
                  <Input
                    label="City"
                    value={branchForm.city}
                    onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })}
                    placeholder="e.g. Pokhara"
                    required
                    disabled={isAddingBranch}
                  />
                  <Input
                    label="Address"
                    value={branchForm.address}
                    onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                    placeholder="Lakeside, Ward 6"
                    disabled={isAddingBranch}
                  />
                  <Input
                    label="Phone"
                    value={branchForm.phone}
                    onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
                    placeholder="+977-98..."
                    disabled={isAddingBranch}
                  />
                  <Input
                    label="Email"
                    type="email"
                    value={branchForm.email}
                    onChange={(e) => setBranchForm({ ...branchForm, email: e.target.value })}
                    placeholder="pokhara@church.org.np"
                    disabled={isAddingBranch}
                  />
                  <Input
                    label="Branch pastor name"
                    value={branchForm.pastorName}
                    onChange={(e) => setBranchForm({ ...branchForm, pastorName: e.target.value })}
                    placeholder="e.g. Ps. Bikash Gurung"
                    disabled={isAddingBranch}
                  />
                  <div>
                    <Input
                      label="Branch pastor login email"
                      type="email"
                      value={branchForm.pastorEmail}
                      onChange={(e) => setBranchForm({ ...branchForm, pastorEmail: e.target.value })}
                      placeholder="pastor@church.org.np"
                      disabled={isAddingBranch}
                    />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Optional. When set, a branch-pastor login is created and its ID and
                      temporary password are emailed from the Church Khata SMTP account.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={
                      isAddingBranch || !branchForm.name.trim() || !branchForm.city.trim()
                    }
                  >
                    <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {isAddingBranch
                      ? "Adding..."
                      : branchForm.parentBranchId
                      ? "Add छोरी मण्डली"
                      : "Add branch"}
                  </Button>
                </div>
              </form>

              <Modal
                isOpen={isAddBranchModalOpen}
                onClose={closeQuickAddModal}
                title="Add Branch / छोरी मण्डली"
                maxWidth="md"
              >
                <form onSubmit={handleQuickAddBranch} className="space-y-4">
                  {modalBranchError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{modalBranchError}</span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="quick-add-branch-parent-select"
                      className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      Branch Type / Parent
                    </label>
                    <select
                      id="quick-add-branch-parent-select"
                      value={quickAddForm.parentBranchId}
                      onChange={(e) =>
                        setQuickAddForm((prev) => ({
                          ...prev,
                          parentBranchId: e.target.value,
                        }))
                      }
                      disabled={isAddingBranch}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
                    >
                      <option value="">Top-level Branch (मुख्य मण्डली / Main Branch)</option>
                      {eligibleParentBranches.map((b: any) => (
                        <option key={b.id} value={b.id}>
                          छोरी मण्डली (Chori Mandali) under: {b.name} ({b.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <Input
                    label="Name *"
                    placeholder="e.g. Bhaktapur Fellowship"
                    value={quickAddForm.name}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    required
                    disabled={isAddingBranch}
                  />

                  <Input
                    label="City *"
                    placeholder="e.g. Bhaktapur"
                    value={quickAddForm.city}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({ ...prev, city: e.target.value }))
                    }
                    required
                    disabled={isAddingBranch}
                  />

                  <Input
                    label="Branch pastor name"
                    placeholder="e.g. Ps. Bikash Gurung"
                    value={quickAddForm.pastorName}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({ ...prev, pastorName: e.target.value }))
                    }
                    disabled={isAddingBranch}
                  />

                  <Input
                    label="Branch pastor login email"
                    type="email"
                    placeholder="pastor@church.org.np"
                    value={quickAddForm.pastorEmail}
                    onChange={(e) =>
                      setQuickAddForm((prev) => ({ ...prev, pastorEmail: e.target.value }))
                    }
                    disabled={isAddingBranch}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    When the pastor email is filled in, a branch-pastor login is created and the
                    login ID and temporary password are emailed from the Church Khata SMTP account.
                  </p>

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddOptional((prev) => !prev)}
                      className="text-xs font-medium text-[#4F46E5] hover:underline dark:text-[#818CF8]"
                    >
                      {showQuickAddOptional
                        ? "Hide optional fields"
                        : "+ Add optional details (Code, Address, Phone, Email)"}
                    </button>
                  </div>

                  {showQuickAddOptional && (
                    <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                      <Input
                        label="Code"
                        placeholder="Auto-generated if blank"
                        value={quickAddForm.code}
                        onChange={(e) =>
                          setQuickAddForm((prev) => ({ ...prev, code: e.target.value }))
                        }
                        disabled={isAddingBranch}
                      />
                      <Input
                        label="Address"
                        placeholder="e.g. Suryabinayak Chowk"
                        value={quickAddForm.address}
                        onChange={(e) =>
                          setQuickAddForm((prev) => ({ ...prev, address: e.target.value }))
                        }
                        disabled={isAddingBranch}
                      />
                      <Input
                        label="Phone"
                        placeholder="+977-98..."
                        value={quickAddForm.phone}
                        onChange={(e) =>
                          setQuickAddForm((prev) => ({ ...prev, phone: e.target.value }))
                        }
                        disabled={isAddingBranch}
                      />
                      <Input
                        label="Email"
                        type="email"
                        placeholder="branch@church.org.np"
                        value={quickAddForm.email}
                        onChange={(e) =>
                          setQuickAddForm((prev) => ({ ...prev, email: e.target.value }))
                        }
                        disabled={isAddingBranch}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={closeQuickAddModal}
                      disabled={isAddingBranch}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={isAddingBranch}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isAddingBranch
                          ? "Creating..."
                          : quickAddForm.parentBranchId
                          ? "Create छोरी मण्डली"
                          : "Create Branch"}
                      </span>
                    </Button>
                  </div>
                </form>
              </Modal>
            </div>
          );
        })()}

          {activeTab === "audit" && (
            <div className="space-y-4">
              <SectionHeading
                title="Audit trail"
                description="Recent administrative actions scoped to this church."
              />
              {Array.isArray(detail.recentAuditLogs) && detail.recentAuditLogs.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/40 text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Timestamp</th>
                        <th className="px-3 py-2 font-semibold">Actor</th>
                        <th className="px-3 py-2 font-semibold">Action</th>
                        <th className="px-3 py-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.recentAuditLogs.map((log: any) => (
                        <tr key={log.id} className="border-t border-border">
                          <td className="px-3 py-2">{log.timestamp}</td>
                          <td className="px-3 py-2">{log.actorName || log.actor}</td>
                          <td className="px-3 py-2">{log.action}</td>
                          <td className="px-3 py-2">{log.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No audit events recorded yet.
                </div>
              )}
            </div>
          )}

{activeTab === "dangerzone" && (
            <div className="space-y-6">
              <SectionHeading
                title="Church lifecycle"
                description="Archive a church to block sign-in and revoke sessions while retaining all records."
              />

              {detail.status === "ARCHIVED" ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <div>
                      <h4 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                        This church is archived
                      </h4>
                      <p className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-300/80">
                        All records are retained, but staff sign-in and portal access are blocked. Restore the church to resume service.
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        className="mt-3"
                        onClick={handleRestore}
                        disabled={busyKey === "restore"}
                      >
                        {busyKey === "restore" ? "Restoring..." : "Restore church"}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 dark:border-rose-900/50 dark:bg-rose-950/20">
                  <div className="flex items-start gap-3">
                    <Trash2 className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
                        Archive this church
                      </h4>
                      <p className="mt-1 text-xs text-rose-800/80 dark:text-rose-300/80">
                        This immediately suspends the tenant and revokes all staff sessions. Members, finances, and audit history are preserved.
                      </p>
                      <label
                        htmlFor="archive-confirm-input"
                        className="mt-3 block text-xs font-semibold text-rose-900 dark:text-rose-200"
                      >
                        Type <span className="font-mono">{detail.name}</span> to confirm
                      </label>
                      <input
                        id="archive-confirm-input"
                        value={archiveConfirm}
                        onChange={(e) => setArchiveConfirm(e.target.value)}
                        disabled={isArchiving}
                        className="mt-1.5 w-full rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm text-rose-950 focus:outline-none focus-visible:ring-1 focus-visible:ring-rose-500 disabled:opacity-60 dark:border-rose-900 dark:bg-[#12131A] dark:text-rose-100"
                        placeholder={detail.name}
                      />
                      <Button
                        variant="danger"
                        size="sm"
                        className="mt-3"
                        onClick={handleArchive}
                        disabled={
                          isArchiving ||
                          archiveConfirm.trim().toLowerCase() !== detail.name.trim().toLowerCase()
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {isArchiving ? "Archiving..." : "Archive church"}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-border p-4">
                <h4 className="text-sm font-semibold text-foreground">Retention policy</h4>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Archiving is a soft-delete. Financial vouchers, member records, and audit logs stay intact for compliance. Permanent deletion is not exposed from the Super Admin console.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SummaryTile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
}) {
  return (
    <div className="rounded-xl border border-border p-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <Icon className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#818CF8]" aria-hidden="true" />
      </div>
      <p className="mt-1.5 text-xl font-extrabold tracking-tight text-foreground">{value}</p>
    </div>
  );
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div>
      <h3 className="text-sm font-bold text-foreground">{title}</h3>
      {description && (
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
