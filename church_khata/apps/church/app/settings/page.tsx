"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  cn,
} from "@church-khata/ui";
import {
  Settings,
  Plus,
  RotateCcw,
  Tag,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  Layers,
  FileText,
  Check,
  X,
  Shield,
  Lock,
  Eye,
  EyeOff,
  Users,
  ClipboardCheck,
  Calendar,
  HeartHandshake,
  Wallet,
  Building2,
  Info,
  Globe,
  MapPin,
  Phone,
  Mail,
} from "lucide-react";
import { apiClient, ChurchBranchItem } from "../../lib/api-client";
import {
  FinancialCategory,
  getCategories,
  saveCategory,
  updateCategory,
  deleteCategory,
  resetToDefaultCategories,
  subscribeCategories,
} from "../../lib/category-store";
import { useBranchContext } from "../../lib/branch-context";
import {
  getBranchPolicy,
  updateBranchPolicy,
  subscribeBranchPolicy,
  resetBranchPolicies,
  BranchVisibilityPolicy,
} from "../../lib/branch-visibility-store";
import { ReportSharingPanel } from "../../components/report-sharing-panel";

export default function ChurchSettingsPage(props: any) {
  const initialTab: "INCOME" | "EXPENSE" | "BRANCHES" | "SHARING" =
    props?.initialTab || "INCOME";
  const {
    currentRole,
    activeBranchId,
    assignedBranchId,
    isProvided,
    branches: ctxBranches,
    isLoadingBranches: ctxBranchesLoading,
    refreshBranches,
    branchesError,
    canManageBranches,
  } = useBranchContext();

  const liveBranches: ChurchBranchItem[] = isProvided ? ctxBranches || [] : [];
  const mainBranch =
    liveBranches.find((b) => b.isMainBranch) || liveBranches[0] || null;

  const effectiveBranchId =
    currentRole === "BRANCH_HEAD" || currentRole === "TREASURER"
      ? assignedBranchId
      : activeBranchId === "ALL"
      ? mainBranch?.id || assignedBranchId || "main"
      : activeBranchId;

  const branchInfo =
    liveBranches.find((b) => b.id === effectiveBranchId) ||
    mainBranch || {
      id: effectiveBranchId,
      name: "Main Branch",
      code: "MAIN",
      city: "",
      isMainBranch: true,
      isActive: true,
    };

  const [categories, setCategories] = useState<FinancialCategory[]>(() => getCategories());
  const [activeTab, setActiveTab] = useState<"INCOME" | "EXPENSE" | "BRANCHES" | "SHARING">(initialTab);
  const [policy, setPolicy] = useState<BranchVisibilityPolicy>(() =>
    getBranchPolicy(effectiveBranchId)
  );
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [type, setType] = useState<"INCOME" | "EXPENSE">("INCOME");
  const [defaultFundName, setDefaultFundName] = useState("General Operating Fund");
  const [description, setDescription] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Head Church branch & chori mandali management
  const [branchForm, setBranchForm] = useState({
    name: "",
    code: "",
    city: "",
    address: "",
    phone: "",
    email: "",
    parentBranchId: "",
  });
  const [isAddingBranch, setIsAddingBranch] = useState(false);
  const isAddingBranchRef = useRef(false);
  const [branchError, setBranchError] = useState<string | null>(null);

  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editBranchForm, setEditBranchForm] = useState({
    name: "",
    code: "",
    city: "",
    address: "",
    phone: "",
    email: "",
    parentBranchId: "",
  });
  const [isUpdatingBranch, setIsUpdatingBranch] = useState(false);
  const isUpdatingBranchRef = useRef(false);
  const [editBranchError, setEditBranchError] = useState<string | null>(null);
  const [togglingBranchId, setTogglingBranchId] = useState<string | null>(null);
  const togglingBranchIdRef = useRef<string | null>(null);

  const loadBranches = React.useCallback(async () => {
    if (refreshBranches) {
      await refreshBranches();
    }
  }, [refreshBranches]);

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAddingBranchRef.current || isAddingBranch) return;
    setBranchError(null);
    if (!branchForm.name.trim() || !branchForm.city.trim()) {
      setBranchError("Branch name and city are required.");
      return;
    }

    if (branchForm.email.trim()) {
      const emailLower = branchForm.email.trim().toLowerCase();
      if (liveBranches.some((b) => b.email && b.email.trim().toLowerCase() === emailLower)) {
        setBranchError(`A branch with email "${branchForm.email.trim()}" already exists.`);
        return;
      }
    }

    if (branchForm.phone.trim()) {
      const phoneTrim = branchForm.phone.trim();
      if (liveBranches.some((b) => b.phone && b.phone.trim() === phoneTrim)) {
        setBranchError(`A branch with phone number "${branchForm.phone.trim()}" already exists.`);
        return;
      }
    }

    isAddingBranchRef.current = true;
    setIsAddingBranch(true);
    try {
      await apiClient.branches.createBranch({
        name: branchForm.name.trim(),
        code: branchForm.code.trim() || undefined,
        city: branchForm.city.trim(),
        address: branchForm.address.trim() || undefined,
        phone: branchForm.phone.trim() || undefined,
        email: branchForm.email.trim() || undefined,
        parentBranchId: branchForm.parentBranchId || undefined,
      });

      setFeedback(
        branchForm.parentBranchId
          ? `छोरी मण्डली "${branchForm.name.trim()}" successfully registered!`
          : `Branch "${branchForm.name.trim()}" successfully created!`
      );
      setBranchForm({
        name: "",
        code: "",
        city: "",
        address: "",
        phone: "",
        email: "",
        parentBranchId: "",
      });
      await loadBranches();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setBranchError(err?.message || "Failed to add branch. Please check inputs.");
    } finally {
      isAddingBranchRef.current = false;
      setIsAddingBranch(false);
    }
  };

  const startEditBranch = (branch: ChurchBranchItem) => {
    if (isUpdatingBranchRef.current || isUpdatingBranch) return;
    setEditBranchError(null);
    setEditingBranchId(branch.id);
    setEditBranchForm({
      name: branch.name || "",
      code: branch.code || "",
      city: branch.city || "",
      address: branch.address || "",
      phone: branch.phone || "",
      email: branch.email || "",
      parentBranchId: branch.parentBranchId || "",
    });
  };

  const handleUpdateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranchId || isUpdatingBranchRef.current || isUpdatingBranch) return;
    setEditBranchError(null);
    if (!editBranchForm.name.trim() || !editBranchForm.city.trim()) {
      setEditBranchError("Branch name and city are required.");
      return;
    }

    isUpdatingBranchRef.current = true;
    setIsUpdatingBranch(true);
    try {
      await apiClient.branches.updateBranch(editingBranchId, {
        name: editBranchForm.name.trim(),
        code: editBranchForm.code.trim() || undefined,
        city: editBranchForm.city.trim(),
        address: editBranchForm.address.trim() || null,
        phone: editBranchForm.phone.trim() || null,
        email: editBranchForm.email.trim() || null,
        parentBranchId: editBranchForm.parentBranchId || null,
        ...(editBranchForm.parentBranchId ? { isMainBranch: false } : {}),
      });
      setFeedback(`Branch "${editBranchForm.name.trim()}" updated successfully.`);
      setEditingBranchId(null);
      await loadBranches();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setEditBranchError(err?.message || "Failed to update branch.");
    } finally {
      isUpdatingBranchRef.current = false;
      setIsUpdatingBranch(false);
    }
  };

  const handleToggleBranchActive = async (branch: ChurchBranchItem) => {
    if (togglingBranchIdRef.current) return;
    togglingBranchIdRef.current = branch.id;
    setTogglingBranchId(branch.id);
    setBranchError(null);
    try {
      await apiClient.branches.updateBranch(branch.id, {
        isActive: !branch.isActive,
      });
      setFeedback(
        `Branch "${branch.name}" ${!branch.isActive ? "activated" : "deactivated"}.`
      );
      await loadBranches();
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setBranchError(err?.message || "Failed to update branch status.");
    } finally {
      togglingBranchIdRef.current = null;
      setTogglingBranchId(null);
    }
  };

  useEffect(() => {
    setCategories(getCategories());
    const unsubCat = subscribeCategories(() => {
      setCategories(getCategories());
    });
    const unsubPol = subscribeBranchPolicy(() => {
      setPolicy(getBranchPolicy(effectiveBranchId));
    });
    return () => {
      unsubCat();
      unsubPol();
    };
  }, [effectiveBranchId]);

  const handleToggleHeadChurchSharing = (
    key: "shareMembers" | "shareAttendance" | "shareEvents" | "shareCareNotes"
  ) => {
    if (currentRole !== "BRANCH_HEAD") {
      setFeedback("Only branch pastors can modify local branch privacy settings.");
      setTimeout(() => setFeedback(null), 3000);
      return;
    }
    const updated = updateBranchPolicy(effectiveBranchId, {
      headChurch: {
        [key]: !policy.headChurch[key],
      },
    });
    setPolicy(updated);
    setFeedback(`Data sharing for ${key.replace("share", "")} updated successfully.`);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleToggleSisterBranchVisibility = () => {
    if (currentRole !== "BRANCH_HEAD") {
      setFeedback("Only branch pastors can modify local branch privacy settings.");
      setTimeout(() => setFeedback(null), 3000);
      return;
    }
    const updated = updateBranchPolicy(effectiveBranchId, {
      sisterBranches: {
        allowCrossVisibility: !policy.sisterBranches.allowCrossVisibility,
      },
    });
    setPolicy(updated);
    setFeedback("Sister branch isolation setting updated.");
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleToggleUmbrellaVisibility = async () => {
    if (currentRole !== "BRANCH_HEAD") {
      setFeedback("Only branch pastors can modify local branch privacy settings.");
      setTimeout(() => setFeedback(null), 3000);
      return;
    }
    const nextVal = !policy.umbrellaVisibility;
    const updated = updateBranchPolicy(effectiveBranchId, {
      umbrellaVisibility: nextVal,
    });
    setPolicy(updated);
    try {
      await apiClient.umbrella.updateBranchVisibility({
        umbrellaVisibility: nextVal,
        umbrellaVisibleFields: updated.umbrellaVisibleFields as Record<string, boolean>,
      });
    } catch {}
    setFeedback(`Umbrella directory visibility ${nextVal ? "enabled" : "disabled"}.`);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleToggleUmbrellaField = async (
    field: "city" | "address" | "phone" | "email" | "memberCount"
  ) => {
    if (currentRole !== "BRANCH_HEAD") {
      setFeedback("Only branch pastors can modify local branch privacy settings.");
      setTimeout(() => setFeedback(null), 3000);
      return;
    }
    const currentFields = policy.umbrellaVisibleFields || {};
    const nextFields = {
      ...currentFields,
      [field]: !currentFields[field],
    };
    const updated = updateBranchPolicy(effectiveBranchId, {
      umbrellaVisibleFields: nextFields,
    });
    setPolicy(updated);
    try {
      await apiClient.umbrella.updateBranchVisibility({
        umbrellaVisibility: policy.umbrellaVisibility,
        umbrellaVisibleFields: nextFields as Record<string, boolean>,
      });
    } catch {}
    setFeedback(`Umbrella directory field "${field}" updated.`);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleOpenAdd = (defaultType: "INCOME" | "EXPENSE") => {
    setEditingId(null);
    setName("");
    setType(defaultType);
    setDefaultFundName("General Operating Fund");
    setDescription("");
    setIsFormOpen(true);
  };

  const handleOpenEdit = (category: FinancialCategory) => {
    setEditingId(category.id);
    setName(category.name);
    setType(category.type);
    setDefaultFundName(category.defaultFundName || "General Operating Fund");
    setDescription(category.description || "");
    setIsFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingId) {
      updateCategory(editingId, {
        name: name.trim(),
        type,
        defaultFundName: defaultFundName.trim() || undefined,
        description: description.trim() || undefined,
      });
      setFeedback(`Category "${name}" updated successfully.`);
    } else {
      saveCategory({
        name: name.trim(),
        type,
        defaultFundName: defaultFundName.trim() || undefined,
        description: description.trim() || undefined,
        isActive: true,
      });
      setFeedback(`Category "${name}" created successfully.`);
    }

    setIsFormOpen(false);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleToggleActive = (category: FinancialCategory) => {
    updateCategory(category.id, { isActive: !category.isActive });
    setFeedback(`Category "${category.name}" is now ${!category.isActive ? "Active" : "Archived"}.`);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleDelete = (category: FinancialCategory) => {
    deleteCategory(category.id);
    setFeedback(`Category "${category.name}" removed.`);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleResetDefaults = () => {
    resetToDefaultCategories();
    setFeedback("All financial categories have been restored to blueprint defaults.");
    setTimeout(() => setFeedback(null), 3000);
  };

  const filteredCategories = categories.filter((c) => c.type === activeTab);

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="h-6 w-6 text-foreground" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Finance & Category Settings
            </h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure transaction categories, default fund linkages, and optional bookkeeper guidance.
          </p>
        </div>

        {activeTab === "INCOME" || activeTab === "EXPENSE" ? (
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetDefaults}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Defaults</span>
            </Button>
            <Button
              size="sm"
              onClick={() => handleOpenAdd(activeTab as "INCOME" | "EXPENSE")}
              className="gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>Add Category</span>
            </Button>
          </div>
        ) : activeTab === "BRANCHES" ? (
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadBranches()}
              disabled={ctxBranchesLoading}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className={cn("h-3.5 w-3.5", ctxBranchesLoading && "animate-spin")} />
              <span>Refresh Branches</span>
            </Button>
          </div>
        ) : activeTab === "SHARING" && currentRole === "BRANCH_HEAD" ? (
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                resetBranchPolicies();
                setPolicy(getBranchPolicy(effectiveBranchId));
                setFeedback("Branch privacy policies restored to defaults.");
                setTimeout(() => setFeedback(null), 3000);
              }}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Privacy Defaults</span>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 text-xs font-medium flex items-center justify-between shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Form Drawer / Dialog (Inline card for simplicity and speed) */}
      {isFormOpen && (
        <Card className="border border-primary/20 bg-card shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">
              {editingId ? "Edit Financial Category" : "Add New Financial Category"}
            </CardTitle>
            <CardDescription className="text-xs">
              Define the category label, type, and optional default fund and description.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Category Name *"
                  placeholder="e.g. Youth Camp Registration"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    Accounting Type *
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as "INCOME" | "EXPENSE")}
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm text-foreground shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="INCOME">Income (Receipt)</option>
                    <option value="EXPENSE">Expense (Payment)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">
                    Default Linked Fund (Optional)
                  </label>
                  <select
                    value={defaultFundName}
                    onChange={(e) => setDefaultFundName(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm text-foreground shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="General Operating Fund">General Operating Fund</option>
                    <option value="Building Project Fund">Building Project Fund</option>
                    <option value="Missions & Outreach">Missions & Outreach</option>
                    <option value="Youth Fellowship Fund">Youth Fellowship Fund</option>
                    <option value="Benevolence / Welfare Fund">Benevolence / Welfare Fund</option>
                  </select>
                  <p className="text-[11px] text-muted-foreground">
                    Auto-selected in the recording drawer when this category is picked.
                  </p>
                </div>

                <Input
                  label="Description / Purpose (Optional)"
                  placeholder="e.g. Weekly collection from main service"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsFormOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm">
                  {editingId ? "Save Changes" : "Create Category"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Main Categories Card */}
      <Card className="border border-border bg-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <Tabs
              value={activeTab}
              onValueChange={(val: any) => setActiveTab(val)}
              className="w-auto"
            >
              <TabsList>
                <TabsTrigger value="INCOME" className="gap-1.5">
                  <span>Income Categories</span>
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {categories.filter((c) => c.type === "INCOME").length}
                  </Badge>
                </TabsTrigger>
                <TabsTrigger value="EXPENSE" className="gap-1.5">
                  <span>Expense Categories</span>
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {categories.filter((c) => c.type === "EXPENSE").length}
                  </Badge>
                </TabsTrigger>
                {currentRole === "CHURCH_HEAD" && (
                  <TabsTrigger value="BRANCHES" className="gap-1.5" data-testid="tab-branches">
                    <Building2 className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#818CF8]" />
                    <span>मण्डली व्यवस्थापन</span>
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                      {liveBranches.length}
                    </Badge>
                  </TabsTrigger>
                )}
                <TabsTrigger value="SHARING" className="gap-1.5" data-testid="tab-sharing">
                  <Shield className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#818CF8]" />
                  <span>Data Sharing &amp; Privacy</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {activeTab === "BRANCHES" ? (
            <div className="p-5 space-y-6">
              {currentRole !== "CHURCH_HEAD" ? (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-amber-900 dark:bg-amber-950/20 dark:border-amber-900/40 dark:text-amber-300 text-xs flex items-center gap-2"
                >
                  <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    Branch creation and छोरी मण्डली hierarchy management are restricted to Head Church leadership (CHURCH_HEAD).
                  </span>
                </div>
              ) : (
                <>
                  {/* Branch List with Chori Mandali Hierarchy */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">
                          Church Branches &amp; छोरी मण्डली (Chori Mandali)
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Top-level branches (मुख्य मण्डली) can have छोरी मण्डली (daughter churches), which cannot have sub-branches of their own.
                        </p>
                      </div>
                    </div>

                    {branchesError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 text-xs flex items-center gap-2"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                        <span>{branchesError}</span>
                      </div>
                    )}

                    {ctxBranchesLoading && liveBranches.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                        Loading branches...
                      </div>
                    ) : liveBranches.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                        No branches found yet. Use the form below to register a branch or छोरी मण्डली.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {(() => {
                          const parents = liveBranches.filter((b) => !b.parentBranchId);
                          const parentIds = new Set(parents.map((p) => p.id));
                          const orphanChildren = liveBranches.filter(
                            (b) => Boolean(b.parentBranchId) && !parentIds.has(b.parentBranchId!)
                          );

                          const renderInlineEditForm = (branch: ChurchBranchItem) => {
                            if (editingBranchId !== branch.id) return null;
                            const hasChildren = liveBranches.some(
                              (c) => c.parentBranchId === branch.id
                            );
                            const isMainLocked = Boolean(branch.isMainBranch);
                            const eligibleEditParents = liveBranches.filter(
                              (p) =>
                                !p.parentBranchId &&
                                p.id !== branch.id &&
                                (p.isActive !== false || p.id === branch.parentBranchId)
                            );

                            return (
                              <form
                                onSubmit={handleUpdateBranch}
                                className="mt-3 pt-3 border-t border-border space-y-3"
                              >
                                {editBranchError && (
                                  <div
                                    role="alert"
                                    className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 text-xs flex items-center gap-2"
                                  >
                                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                                    <span>{editBranchError}</span>
                                  </div>
                                )}

                                <div className="space-y-1.5">
                                  <label className="block text-xs font-semibold text-foreground">
                                    Re-parent / Hierarchy
                                  </label>
                                  <select
                                    value={editBranchForm.parentBranchId}
                                    disabled={hasChildren || isMainLocked}
                                    onChange={(e) =>
                                      setEditBranchForm((prev) => ({
                                        ...prev,
                                        parentBranchId: e.target.value,
                                      }))
                                    }
                                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm text-foreground shadow-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-60"
                                  >
                                    <option value="">
                                      None (Top-Level मुख्य मण्डली / Main Branch)
                                    </option>
                                    {eligibleEditParents.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        छोरी मण्डली under: {p.name}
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

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <Input
                                    label="Name *"
                                    value={editBranchForm.name}
                                    onChange={(e) =>
                                      setEditBranchForm((prev) => ({
                                        ...prev,
                                        name: e.target.value,
                                      }))
                                    }
                                    required
                                  />
                                  <Input
                                    label="City *"
                                    value={editBranchForm.city}
                                    onChange={(e) =>
                                      setEditBranchForm((prev) => ({
                                        ...prev,
                                        city: e.target.value,
                                      }))
                                    }
                                    required
                                  />
                                  <Input
                                    label="Code"
                                    value={editBranchForm.code}
                                    onChange={(e) =>
                                      setEditBranchForm((prev) => ({
                                        ...prev,
                                        code: e.target.value,
                                      }))
                                    }
                                  />
                                  <Input
                                    label="Address"
                                    value={editBranchForm.address}
                                    onChange={(e) =>
                                      setEditBranchForm((prev) => ({
                                        ...prev,
                                        address: e.target.value,
                                      }))
                                    }
                                  />
                                  <Input
                                    label="Phone"
                                    value={editBranchForm.phone}
                                    onChange={(e) =>
                                      setEditBranchForm((prev) => ({
                                        ...prev,
                                        phone: e.target.value,
                                      }))
                                    }
                                  />
                                  <Input
                                    label="Email"
                                    type="email"
                                    value={editBranchForm.email}
                                    onChange={(e) =>
                                      setEditBranchForm((prev) => ({
                                        ...prev,
                                        email: e.target.value,
                                      }))
                                    }
                                  />
                                </div>

                                <div className="flex items-center justify-end gap-2">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      if (isUpdatingBranchRef.current || isUpdatingBranch) return;
                                      setEditingBranchId(null);
                                      setEditBranchError(null);
                                    }}
                                    disabled={isUpdatingBranch}
                                  >
                                    Cancel
                                  </Button>
                                  <Button type="submit" size="sm" disabled={isUpdatingBranch}>
                                    {isUpdatingBranch ? "Saving..." : "Save Branch"}
                                  </Button>
                                </div>
                              </form>
                            );
                          };

                          const renderChildCard = (child: ChurchBranchItem, parentName?: string) => (
                            <div
                              key={child.id}
                              className="ml-6 rounded-xl border border-border/80 bg-muted/20 p-3 space-y-2"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-muted-foreground text-xs">↳</span>
                                    <span className="font-semibold text-xs text-foreground">
                                      {child.name}
                                    </span>
                                    <Badge variant="outline" className="text-[10px] font-mono">
                                      {child.code}
                                    </Badge>
                                    <Badge variant="secondary" className="text-[10px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                      {parentName ? `छोरी मण्डली of ${parentName}` : "छोरी मण्डली"}
                                    </Badge>
                                    {!child.isActive && (
                                      <Badge variant="secondary" className="text-[10px]">
                                        Inactive
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pl-4">
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="h-3 w-3" />
                                      {child.city}
                                      {child.address ? ` • ${child.address}` : ""}
                                    </span>
                                    {child.phone && (
                                      <span className="inline-flex items-center gap-1">
                                        <Phone className="h-3 w-3" />
                                        {child.phone}
                                      </span>
                                    )}
                                    {child.email && (
                                      <span className="inline-flex items-center gap-1">
                                        <Mail className="h-3 w-3" />
                                        {child.email}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {(canManageBranches || currentRole === "CHURCH_HEAD") && (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      disabled={isUpdatingBranch}
                                      onClick={() => startEditBranch(child)}
                                      className="h-7 px-2 text-[11px]"
                                    >
                                      Edit / Re-parent
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={Boolean(togglingBranchId)}
                                      onClick={() => void handleToggleBranchActive(child)}
                                      className="h-7 px-2 text-[11px]"
                                    >
                                      {child.isActive ? "Deactivate" : "Activate"}
                                    </Button>
                                  </div>
                                )}
                              </div>
                              {renderInlineEditForm(child)}
                            </div>
                          );

                          return (
                            <>
                              {parents.map((parent) => {
                                const children = liveBranches.filter(
                                  (c) => c.parentBranchId === parent.id
                                );
                                return (
                                  <div key={parent.id} className="space-y-2">
                                    <div className="rounded-xl border border-border bg-background p-3.5 space-y-2">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="space-y-1">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <Building2 className="h-4 w-4 text-primary shrink-0" />
                                            <span className="font-semibold text-sm text-foreground">
                                              {parent.name}
                                            </span>
                                            <Badge variant="outline" className="text-[10px] font-mono">
                                              {parent.code}
                                            </Badge>
                                            {parent.isMainBranch && (
                                              <Badge variant="secondary" className="text-[10px] bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                                                मुख्य मण्डली (Main)
                                              </Badge>
                                            )}
                                            {children.length > 0 && (
                                              <Badge variant="outline" className="text-[10px]">
                                                {children.length} छोरी मण्डली
                                              </Badge>
                                            )}
                                            {!parent.isActive && (
                                              <Badge variant="secondary" className="text-[10px]">
                                                Inactive
                                              </Badge>
                                            )}
                                          </div>
                                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                            <span className="inline-flex items-center gap-1">
                                              <MapPin className="h-3 w-3" />
                                              {parent.city}
                                              {parent.address ? ` • ${parent.address}` : ""}
                                            </span>
                                            {parent.phone && (
                                              <span className="inline-flex items-center gap-1">
                                                <Phone className="h-3 w-3" />
                                                {parent.phone}
                                              </span>
                                            )}
                                            {parent.email && (
                                              <span className="inline-flex items-center gap-1">
                                                <Mail className="h-3 w-3" />
                                                {parent.email}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        {(canManageBranches || currentRole === "CHURCH_HEAD") && (
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <Button
                                              type="button"
                                              variant="outline"
                                              size="sm"
                                              disabled={isUpdatingBranch}
                                              onClick={() => startEditBranch(parent)}
                                              className="h-7 px-2 text-[11px]"
                                            >
                                              Edit / Re-parent
                                            </Button>
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              disabled={Boolean(togglingBranchId)}
                                              onClick={() => void handleToggleBranchActive(parent)}
                                              className="h-7 px-2 text-[11px]"
                                            >
                                              {parent.isActive ? "Deactivate" : "Activate"}
                                            </Button>
                                          </div>
                                        )}
                                      </div>
                                      {renderInlineEditForm(parent)}
                                    </div>

                                    {children.map((child) => renderChildCard(child, parent.name))}
                                  </div>
                                );
                              })}

                              {orphanChildren.map((orphan) =>
                                renderChildCard(orphan, orphan.parentBranchName || undefined)
                              )}
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Add Branch / Chori Mandali Form */}
                  <div className="rounded-xl border border-border bg-muted/15 p-4 space-y-4">
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        Add New Branch or छोरी मण्डली (Chori Mandali)
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Email and phone number must be unique across all branches in your church organization.
                      </p>
                    </div>

                    {branchError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 text-xs flex items-center gap-2"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                        <span>{branchError}</span>
                      </div>
                    )}

                    <form onSubmit={handleAddBranch} className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-foreground">
                          Branch Hierarchy / छोरी मण्डली (Chori Mandali)
                        </label>
                        <select
                          value={branchForm.parentBranchId}
                          onChange={(e) =>
                            setBranchForm((prev) => ({
                              ...prev,
                              parentBranchId: e.target.value,
                            }))
                          }
                          className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm text-foreground shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                        >
                          <option value="">None (Top-Level मुख्य मण्डली / Main Branch)</option>
                          {liveBranches
                            .filter((b) => !b.parentBranchId && b.isActive !== false)
                            .map((b) => (
                              <option key={b.id} value={b.id}>
                                छोरी मण्डली under: {b.name} ({b.code}){b.isMainBranch ? " — Main" : ""}
                              </option>
                            ))}
                        </select>
                        <p className="text-[11px] text-muted-foreground">
                          Select a parent branch to create a छोरी मण्डली (daughter church). Sub-branches cannot have their own sub-branches.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label="Branch Name *"
                          placeholder="e.g. Pokhara Fellowship"
                          value={branchForm.name}
                          onChange={(e) =>
                            setBranchForm((prev) => ({ ...prev, name: e.target.value }))
                          }
                          required
                        />
                        <Input
                          label="Branch Code (Optional)"
                          placeholder="Auto-generated if blank"
                          value={branchForm.code}
                          onChange={(e) =>
                            setBranchForm((prev) => ({ ...prev, code: e.target.value }))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label="City *"
                          placeholder="e.g. Pokhara"
                          value={branchForm.city}
                          onChange={(e) =>
                            setBranchForm((prev) => ({ ...prev, city: e.target.value }))
                          }
                          required
                        />
                        <Input
                          label="Address (Optional)"
                          placeholder="e.g. Lakeside, Ward 6"
                          value={branchForm.address}
                          onChange={(e) =>
                            setBranchForm((prev) => ({ ...prev, address: e.target.value }))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label="Unique Phone (Optional)"
                          placeholder="+977-98..."
                          value={branchForm.phone}
                          onChange={(e) =>
                            setBranchForm((prev) => ({ ...prev, phone: e.target.value }))
                          }
                        />
                        <Input
                          label="Unique Email (Optional)"
                          type="email"
                          placeholder="pokhara@church.org.np"
                          value={branchForm.email}
                          onChange={(e) =>
                            setBranchForm((prev) => ({ ...prev, email: e.target.value }))
                          }
                        />
                      </div>

                      <div className="flex justify-end pt-2 border-t border-border">
                        <Button type="submit" size="sm" disabled={isAddingBranch} className="gap-1.5">
                          <Plus className="h-4 w-4" />
                          <span>
                            {isAddingBranch
                              ? "Saving..."
                              : branchForm.parentBranchId
                              ? "Add छोरी मण्डली"
                              : "Add Branch"}
                          </span>
                        </Button>
                      </div>
                    </form>
                  </div>
                </>
              )}
            </div>
          ) : activeTab === "SHARING" ? (
            <div className="divide-y divide-border/60">
              {/* Oversight Notice for Non-Branch Roles */}
              {currentRole !== "BRANCH_HEAD" && (
                <div
                  role="alert"
                  className="p-3 bg-amber-50/80 border-b border-amber-200 text-amber-900 dark:bg-amber-950/20 dark:border-amber-900/40 dark:text-amber-300 text-xs flex items-center gap-2"
                >
                  <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    <strong>Oversight View (Read-Only):</strong> Data sharing and privacy settings are managed exclusively by local branch pastors using their dedicated credentials.
                  </span>
                </div>
              )}

              {/* Context Summary Header */}
              <div className="p-4 bg-muted/20 border-b border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#4F46E5] dark:text-[#818CF8]" />
                    <span className="font-semibold text-sm text-foreground">
                      Branch Data Sharing &amp; Privacy Policy
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Configure what Church Leadership or sister branches can access. Sensitive financial accounts are strictly quarantined.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="border-border">
                    <Building2 className="h-3.5 w-3.5 mr-1 text-muted-foreground" />
                    <span>{branchInfo.name}</span>
                  </Badge>
                  <Badge variant="outline" className="text-emerald-600 border-emerald-500/30 dark:text-emerald-400">
                    <span>{currentRole === "BRANCH_HEAD" ? "Branch Controls" : "Head Church Oversight"}</span>
                  </Badge>
                </div>
              </div>

              {/* Opt-in aggregate report sharing with the church chain */}
              <ReportSharingPanel
                branchId={effectiveBranchId}
                branchName={branchInfo.name}
                hierarchyBranches={liveBranches}
                canEdit={currentRole === "BRANCH_HEAD"}
              />

              {/* 1. Member Directory */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 text-[#4F46E5] dark:text-[#818CF8] shrink-0 mt-0.5">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">Member Directory &amp; Households</span>
                      <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">
                        Insensitive
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Allow Head Church leadership to view congregant contact profiles and sacramental family trees.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    disabled={currentRole !== "BRANCH_HEAD"}
                    variant={policy.headChurch.shareMembers ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleToggleHeadChurchSharing("shareMembers")}
                    className={`h-8 gap-1.5 text-xs ${policy.headChurch.shareMembers ? "bg-[#4F46E5] text-white" : ""}`}
                  >
                    {policy.headChurch.shareMembers ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Shared with Head</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Private / Restricted</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* 2. Attendance Trends */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 text-[#4F46E5] dark:text-[#818CF8] shrink-0 mt-0.5">
                    <ClipboardCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">Attendance Metrics &amp; Services</span>
                      <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">
                        Insensitive
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Share aggregate service attendance headcounts and visitor tracking with central denomination.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    disabled={currentRole !== "BRANCH_HEAD"}
                    variant={policy.headChurch.shareAttendance ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleToggleHeadChurchSharing("shareAttendance")}
                    className={`h-8 gap-1.5 text-xs ${policy.headChurch.shareAttendance ? "bg-[#4F46E5] text-white" : ""}`}
                  >
                    {policy.headChurch.shareAttendance ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Shared with Head</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Private / Restricted</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* 3. Ministry Calendar & Events */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 text-[#4F46E5] dark:text-[#818CF8] shrink-0 mt-0.5">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">Ministry Calendar &amp; Fellowship Events</span>
                      <Badge variant="secondary" className="text-[10px] py-0 px-1.5 font-normal">
                        Insensitive
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Publish local prayer meetings, retreats, and outreach schedules to the network calendar.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    disabled={currentRole !== "BRANCH_HEAD"}
                    variant={policy.headChurch.shareEvents ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleToggleHeadChurchSharing("shareEvents")}
                    className={`h-8 gap-1.5 text-xs ${policy.headChurch.shareEvents ? "bg-[#4F46E5] text-white" : ""}`}
                  >
                    {policy.headChurch.shareEvents ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Shared with Head</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Private / Restricted</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* 4. Pastoral Care Notes */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                    <HeartHandshake className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">Pastoral Counseling &amp; Care Records</span>
                      <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-semibold text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-900/50">
                        Confidential
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Private pastoral counseling logs, hospital visit notes, and member care histories. Kept strictly confidential by default.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    disabled={currentRole !== "BRANCH_HEAD"}
                    variant={policy.headChurch.shareCareNotes ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleToggleHeadChurchSharing("shareCareNotes")}
                    className={`h-8 gap-1.5 text-xs ${policy.headChurch.shareCareNotes ? "bg-amber-600 hover:bg-amber-700 text-white" : ""}`}
                  >
                    {policy.headChurch.shareCareNotes ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>Shared with Head</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>Confidential to Branch</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* 5. Branch Finances - STRICTLY QUARANTINED */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4 bg-rose-50/40 dark:bg-rose-950/20">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5">
                    <Lock className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">Branch Finances &amp; Double-Entry Cash Books</span>
                      <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-bold text-rose-700 dark:text-rose-400 border-rose-300 dark:border-rose-900/50">
                        Strictly Quarantined
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Branch Finances are strictly quarantined to local administration and cannot be accessed by Head Church. Local cash registers, vouchers, and member giving receipts cannot be shared.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="h-8 px-3 text-xs font-semibold text-rose-700 border-rose-300 bg-rose-50 dark:text-rose-400 dark:border-rose-900/60 dark:bg-rose-950/50 inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Permanently Locked</span>
                  </Badge>
                </div>
              </div>

              {/* 6. Sister Branch Isolation */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 shrink-0 mt-0.5">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">Sister Branch Isolation</span>
                      <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-medium">
                        Strict Silo
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Complete isolation between sister branches. No other branch pastor or member can view this branch&apos;s data.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    disabled={currentRole !== "BRANCH_HEAD"}
                    variant={policy.sisterBranches.allowCrossVisibility ? "outline" : "default"}
                    size="sm"
                    onClick={handleToggleSisterBranchVisibility}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>{policy.sisterBranches.allowCrossVisibility ? "Cross-Visibility Open" : "Isolated (Default)"}</span>
                  </Button>
                </div>
              </div>

              {/* 7. Umbrella Network Directory Opt-In & Granular Privacy */}
              <div className="p-4 bg-muted/10 border-t border-border/60 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                      <Globe className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-foreground">
                          Umbrella Network Directory Opt-In
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] py-0 px-1.5 font-medium",
                            policy.umbrellaVisibility
                              ? "text-emerald-700 border-emerald-300 bg-emerald-50"
                              : "text-zinc-600 border-zinc-300"
                          )}
                        >
                          {policy.umbrellaVisibility ? "Opted In" : "Hidden (Default)"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Opt-in to appear in the shared umbrella network directory. Defaults to completely hidden. Only branches explicitly opted-in appear to sister churches.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      data-testid="btn-toggle-umbrella-visibility"
                      disabled={currentRole !== "BRANCH_HEAD"}
                      variant={policy.umbrellaVisibility ? "default" : "outline"}
                      size="sm"
                      onClick={handleToggleUmbrellaVisibility}
                      className={cn(
                        "h-8 gap-1.5 text-xs",
                        policy.umbrellaVisibility ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""
                      )}
                    >
                      {policy.umbrellaVisibility ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Visible in Directory</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Hidden (Default)</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Granular Field Checkboxes */}
                <div className="ml-0 sm:ml-11 pt-2 border-t border-border/40">
                  <div className="text-xs font-semibold text-foreground mb-2">
                    Directory Visible Fields (Granular Selection):
                  </div>
                  <p className="text-xs text-muted-foreground mb-3">
                    Choose which specific branch attributes are exposed to umbrella participants when directory appearance is active. Unchecked fields are masked with &quot;—&quot;.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {(
                      [
                        { key: "city", label: "City / Region" },
                        { key: "address", label: "Physical Address" },
                        { key: "phone", label: "Phone Number" },
                        { key: "email", label: "Public Email" },
                        { key: "memberCount", label: "Member Headcount" },
                      ] as const
                    ).map(({ key, label }) => {
                      const isChecked = !!policy.umbrellaVisibleFields?.[key];
                      return (
                        <label
                          key={key}
                          className="flex items-center gap-2 p-2 rounded-md border border-border/60 bg-background hover:bg-muted/30 cursor-pointer text-xs"
                        >
                          <input
                            type="checkbox"
                            data-testid={`checkbox-umbrella-${key}`}
                            disabled={currentRole !== "BRANCH_HEAD"}
                            checked={isChecked}
                            onChange={() => handleToggleUmbrellaField(key)}
                            className="rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="text-foreground font-medium">{label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="w-[30%]">Category Name</TableHead>
                <TableHead className="w-[25%]">Default Linked Fund</TableHead>
                <TableHead className="w-[25%]">Description</TableHead>
                <TableHead className="w-[10%]">Status</TableHead>
                <TableHead className="w-[10%] text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCategories.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground text-sm">
                    No categories found. Click &quot;Add Category&quot; or &quot;Reset to Defaults&quot;.
                  </TableCell>
                </TableRow>
              ) : (
                filteredCategories.map((cat) => (
                  <TableRow key={cat.id} className="border-border hover:bg-muted/40">
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Tag className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="font-semibold text-sm text-foreground">
                          {cat.name}
                        </span>
                        {cat.isSystem && (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            Preset
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      {cat.defaultFundName ? (
                        <Badge variant="secondary" className="text-xs">
                          {cat.defaultFundName}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">None</span>
                      )}
                    </TableCell>

                    <TableCell>
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {cat.description || "—"}
                      </p>
                    </TableCell>

                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(cat)}
                        title="Click to toggle status"
                        className="cursor-pointer"
                      >
                        <Badge
                          variant={cat.isActive ? "success" : "secondary"}
                          className="capitalize cursor-pointer"
                        >
                          {cat.isActive ? "Active" : "Archived"}
                        </Badge>
                      </button>
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenEdit(cat)}
                          className="h-8 w-8 p-0"
                          title="Edit"
                        >
                          <Edit2 className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                        </Button>
                        {!cat.isSystem && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(cat)}
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
