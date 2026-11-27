"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalContent,
  ModalFooter,
  Button,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Badge,
} from "@church-khata/ui";
import {
  UserPlus,
  Home,
  ShieldCheck,
  MapPin,
  Link2,
  Plus,
  Trash2,
  AlertCircle,
  Users,
  Lock,
} from "lucide-react";
import { useBranchContext } from "../../lib/branch-context";
import { apiClient } from "../../lib/api-client";
import { ChurchMember } from "../../lib/mock-members-data";

interface AddMemberDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (member: ChurchMember) => void;
  defaultFamilyId?: string;
  initialTab?: string;
}

export function AddMemberDialog({
  isOpen,
  onClose,
  onCreated,
  defaultFamilyId,
  initialTab = "personal",
}: AddMemberDialogProps) {
  const {
    currentRole,
    activeBranchId,
    assignedBranchId,
    isLocked,
    isLockedToBranch,
    branches,
  } = useBranchContext();
  const isBranchLocked = Boolean(
    isLockedToBranch ||
      isLocked ||
      currentRole === "BRANCH_HEAD" ||
      currentRole === "TREASURER"
  );

  const liveBranches = branches || [];
  const activeBranches = liveBranches.filter((b) => b.isActive !== false);
  const parentBranches = activeBranches.filter((b) => !b.parentBranchId);
  const parentBranchIds = new Set(parentBranches.map((p) => p.id));
  const orphanBranches = activeBranches.filter(
    (b) => Boolean(b.parentBranchId) && !parentBranchIds.has(b.parentBranchId!)
  );
  const orderedBranches = [
    ...parentBranches.flatMap((parent) => [
      parent,
      ...activeBranches.filter((c) => c.parentBranchId === parent.id),
    ]),
    ...orphanBranches,
  ];
  const assignedBranchRecord = liveBranches.find((b) => b.id === assignedBranchId);

  const resolveDefaultBranchId = () => {
    if (isBranchLocked) return assignedBranchId;
    if (
      activeBranchId &&
      activeBranchId !== "ALL" &&
      orderedBranches.some((b) => b.id === activeBranchId)
    ) {
      return activeBranchId;
    }
    return (orderedBranches.find((b) => b.isMainBranch) || orderedBranches[0])?.id || "";
  };

  const [activeTab, setActiveTab] = useState(initialTab);

  // Form State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("+977-98");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "OTHER">("MALE");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [maritalStatus, setMaritalStatus] = useState<"SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED">("SINGLE");
  const [profession, setProfession] = useState("STUDENT");

  // Sacramental & Branch
  const [baptismStatus, setBaptismStatus] = useState(false);
  const [baptismDate, setBaptismDate] = useState("");
  const [membershipStatus, setMembershipStatus] = useState<"ACTIVE" | "PROSPECTIVE">("ACTIVE");
  const [branchId, setBranchId] = useState<string>(() => resolveDefaultBranchId());

  // Umbrella Network Directory Opt-In & Privacy
  const [umbrellaVisibility, setUmbrellaVisibility] = useState(false);
  const [visiblePhone, setVisiblePhone] = useState(false);
  const [visibleEmail, setVisibleEmail] = useState(false);
  const [visibleAddress, setVisibleAddress] = useState(false);
  const [visibleChurchRole, setVisibleChurchRole] = useState(false);

  // Household & Address
  const [householdMode, setHouseholdMode] = useState<"new" | "existing" | "none">(
    defaultFamilyId ? "existing" : "new"
  );
  const [familyId, setFamilyId] = useState(defaultFamilyId || "");
  const [newFamilyName, setNewFamilyName] = useState("");
  const [familyRole, setFamilyRole] = useState<"HEAD" | "SPOUSE" | "CHILD" | "PARENT" | "SIBLING" | "RELATIVE" | "OTHER">(
    defaultFamilyId ? "CHILD" : "HEAD"
  );

  const [province, setProvince] = useState("Bagmati");
  const [district, setDistrict] = useState("Kathmandu");
  const [municipality, setMunicipality] = useState("");
  const [ward, setWard] = useState("");
  const [street, setStreet] = useState("");

  // Initial relationships drafts
  const [initialRelationships, setInitialRelationships] = useState<
    Array<{
      key: string;
      relatedMemberId: string;
      type: "PARENT" | "CHILD" | "SPOUSE" | "SIBLING";
      nature: "BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN";
    }>
  >([]);

  // Directory choices
  const [availableMembers, setAvailableMembers] = useState<ChurchMember[]>([]);
  const [availableFamilies, setAvailableFamilies] = useState<any[]>([]);
  const [isLoadingFamilies, setIsLoadingFamilies] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isBranchLocked) {
      setBranchId(assignedBranchId);
    } else if (!branchId || !orderedBranches.some((b) => b.id === branchId)) {
      setBranchId(resolveDefaultBranchId());
    }
  }, [isBranchLocked, assignedBranchId, activeBranchId, branches]);

  useEffect(() => {
    if (!isOpen) return;

    setActiveTab("personal");
    setFirstName("");
    setLastName("");
    setPhone("+977-98");
    setEmail("");
    setGender("MALE");
    setDateOfBirth("");
    setMaritalStatus("SINGLE");
    setProfession("STUDENT");
    setBaptismStatus(false);
    setBaptismDate("");
    setMembershipStatus("ACTIVE");
    setBranchId(resolveDefaultBranchId());
    setHouseholdMode(defaultFamilyId ? "existing" : "new");
    setFamilyId(defaultFamilyId || "");
    setNewFamilyName("");
    setFamilyRole(defaultFamilyId ? "CHILD" : "HEAD");
    setProvince("Bagmati");
    setDistrict("Kathmandu");
    setMunicipality("");
    setWard("");
    setStreet("");
    setInitialRelationships([]);
    setUmbrellaVisibility(false);
    setVisiblePhone(false);
    setVisibleEmail(false);
    setVisibleAddress(false);
    setVisibleChurchRole(false);
    setError(null);

    // Fetch members and families for choices
    apiClient.members
      .getMembers({ branchId: isBranchLocked ? assignedBranchId : activeBranchId })
      .then((list) => {
        if (Array.isArray(list)) setAvailableMembers(list);
      })
      .catch((err) => {
        console.warn("[add-member-dialog] Could not load members", err);
      });

    setIsLoadingFamilies(true);
    apiClient.members
      .getFamilies()
      .then((list) => {
        if (Array.isArray(list)) {
          setAvailableFamilies(list);
          if (defaultFamilyId) {
            setFamilyId(defaultFamilyId);
          }
        }
      })
      .catch((err) => {
        console.warn("[add-member-dialog] Could not load families", err);
      })
      .finally(() => {
        setIsLoadingFamilies(false);
      });
  }, [isOpen, defaultFamilyId]);

  const addRelationshipDraft = () => {
    const householdMembers = familyId ? availableMembers.filter((m) => m.familyId === familyId) : [];
    const defaultRelMember =
      householdMembers.find((m) => m.familyRole === "HEAD") ||
      householdMembers[0] ||
      availableMembers[0];

    setInitialRelationships((prev) => [
      ...prev,
      {
        key: `draft-${Date.now()}-${Math.random()}`,
        relatedMemberId: defaultRelMember?.id || "",
        type: familyRole === "CHILD" ? "PARENT" : familyRole === "SPOUSE" ? "SPOUSE" : "PARENT",
        nature: "BIOLOGICAL",
      },
    ]);
  };

  const removeRelationshipDraft = (key: string) => {
    setInitialRelationships((prev) => prev.filter((r) => r.key !== key));
  };

  const handleClose = () => {
    if (submittingRef.current || submitting) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    if (!firstName.trim() || !lastName.trim()) {
      setActiveTab("personal");
      setError("First name and Last name are required.");
      return;
    }
    if (!phone.trim() || phone.trim() === "+977-98") {
      setActiveTab("personal");
      setError("A valid phone number is required.");
      return;
    }
    if (householdMode === "existing" && !familyId) {
      setActiveTab("household");
      setError("Please select an existing church household from the dropdown.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const created = await apiClient.members.registerMember({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fullName: `${firstName.trim()} ${lastName.trim()}`,
        phone: phone.trim(),
        email: email.trim() || undefined,
        gender,
        dateOfBirth: dateOfBirth || undefined,
        baptismDate: baptismDate || undefined,
        baptismStatus,
        maritalStatus,
        profession,
        branchId: isBranchLocked ? assignedBranchId : branchId,
        membershipStatus,
        householdMode,
        familyId: householdMode === "existing" ? familyId : undefined,
        newFamilyName:
          householdMode === "new"
            ? (newFamilyName.trim() || `${lastName.trim()} Family Household`)
            : undefined,
        familyRole: householdMode !== "none" ? familyRole : undefined,
        address: {
          province,
          district,
          municipality,
          ward,
          street,
        },
        initialRelationships: initialRelationships
          .filter((r) => Boolean(r.relatedMemberId))
          .map((r) => ({
            relatedMemberId: r.relatedMemberId,
            type: r.type,
            nature: r.nature,
          })),
        umbrellaVisibility,
        umbrellaVisibleFields: {
          phone: visiblePhone,
          email: visibleEmail,
          address: visibleAddress,
          churchRole: visibleChurchRole,
        },
      });

      onCreated?.(created);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to register congregant.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <ModalHeader>
          <ModalTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            <span>Comprehensive Member Registration</span>
          </ModalTitle>
          <ModalDescription>
            Register new congregant with sacramental milestones, household lineage, and Nepali address.
          </ModalDescription>
        </ModalHeader>

        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-destructive/10 p-3 text-xs text-destructive border border-destructive/20">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="bg-muted p-1 grid grid-cols-4 w-full">
            <TabsTrigger value="personal" className="text-xs">
              Personal
            </TabsTrigger>
            <TabsTrigger value="sacraments" className="text-xs">
              Sacraments
            </TabsTrigger>
            <TabsTrigger value="household" className="text-xs">
              Household
            </TabsTrigger>
            <TabsTrigger value="kinship" className="text-xs flex items-center gap-1">
              <span>Kinship</span>
              {initialRelationships.length > 0 && (
                <Badge variant="outline" className="h-4 w-4 p-0 text-[10px] justify-center">
                  {initialRelationships.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Personal Information */}
          <TabsContent value="personal" className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  First Name <span className="text-destructive">*</span>
                </label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g. Timothy"
                  required
                  className="text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Last Name <span className="text-destructive">*</span>
                </label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g. Gurung"
                  required
                  className="text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Phone Number <span className="text-destructive">*</span>
                </label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+977-98XXXXXXXX"
                  required
                  className="text-xs font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Email Address</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Date of Birth</label>
                <Input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Marital Status</label>
                <select
                  value={maritalStatus}
                  onChange={(e) => setMaritalStatus(e.target.value as any)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
                >
                  <option value="SINGLE">Single</option>
                  <option value="MARRIED">Married</option>
                  <option value="DIVORCED">Divorced</option>
                  <option value="WIDOWED">Widowed</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Profession / Vocation</label>
              <select
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
              >
                <option value="STUDENT">Student</option>
                <option value="TEACHER">Teacher / Educator</option>
                <option value="DOCTOR">Healthcare / Doctor</option>
                <option value="ENGINEER">Engineer / IT</option>
                <option value="BUSINESS_OWNER">Business Owner / Merchant</option>
                <option value="FARMER">Agriculture / Farmer</option>
                <option value="PRIVATE_EMPLOYEE">Private Service</option>
                <option value="GOVERNMENT_EMPLOYEE">Government Service</option>
                <option value="HOUSEWIFE">Homemaker</option>
                <option value="RETIRED">Retired</option>
                <option value="OTHER">Other Profession</option>
              </select>
            </div>
          </TabsContent>

          {/* Tab 2: Sacraments & Church Information */}
          <TabsContent value="sacraments" className="space-y-4 pt-1">
            <div className="rounded-xl border border-border p-3.5 bg-muted/20 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-foreground block">Baptism Milestone</span>
                  <span className="text-[11px] text-muted-foreground">
                    Has the congregant received biblical water baptism?
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={baptismStatus}
                  onChange={(e) => setBaptismStatus(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary/20"
                />
              </div>

              {baptismStatus && (
                <div className="pt-2 border-t border-border/60">
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Baptism Date (AD)
                  </label>
                  <Input
                    type="date"
                    value={baptismDate}
                    onChange={(e) => setBaptismDate(e.target.value)}
                    className="text-xs"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-foreground block">Branch Congregation</label>
                  {isBranchLocked && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-0.5">
                      <Lock className="h-2.5 w-2.5" />
                      Assigned Branch
                    </span>
                  )}
                </div>
                <select
                  value={isBranchLocked ? assignedBranchId : branchId}
                  disabled={isBranchLocked}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {orderedBranches.length === 0 ? (
                    isBranchLocked && assignedBranchId ? (
                      <option value={assignedBranchId}>
                        {assignedBranchRecord
                          ? `${assignedBranchRecord.parentBranchId ? "↳ " : ""}${assignedBranchRecord.name}${assignedBranchRecord.isActive === false ? " (Inactive)" : ""}`
                          : assignedBranchId}
                      </option>
                    ) : (
                      <option value="">No branches available</option>
                    )
                  ) : (
                    <>
                      {isBranchLocked &&
                        assignedBranchId &&
                        !orderedBranches.some((b) => b.id === assignedBranchId) && (
                          <option value={assignedBranchId}>
                            {assignedBranchRecord
                              ? `${assignedBranchRecord.parentBranchId ? "↳ " : ""}${assignedBranchRecord.name}${assignedBranchRecord.isActive === false ? " (Inactive)" : ""}`
                              : assignedBranchId}
                          </option>
                        )}
                      {orderedBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.parentBranchId ? `↳ ${b.name}` : b.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Initial Membership Status</label>
                <select
                  value={membershipStatus}
                  onChange={(e) => setMembershipStatus(e.target.value as any)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
                >
                  <option value="ACTIVE">Active Member</option>
                  <option value="PROSPECTIVE">Prospective / Inquirer</option>
                </select>
              </div>
            </div>

            {/* Umbrella Directory Privacy Section */}
            <div className="rounded-xl border border-border p-3.5 bg-muted/20 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-foreground block">
                    Umbrella Directory Appearance
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Include congregant in the shared umbrella network directory (default: hidden).
                  </span>
                </div>
                <input
                  type="checkbox"
                  data-testid="input-member-umbrella-visibility"
                  checked={umbrellaVisibility}
                  onChange={(e) => setUmbrellaVisibility(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary/20"
                />
              </div>

              {umbrellaVisibility && (
                <div className="pt-2 border-t border-border/60 space-y-2">
                  <span className="text-[11px] font-medium text-foreground block">
                    Shared Attributes (Granular Selection):
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex items-center gap-2 p-1.5 rounded border border-border/50 bg-background cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="checkbox-member-visible-phone"
                        checked={visiblePhone}
                        onChange={(e) => setVisiblePhone(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-border text-primary"
                      />
                      <span>Mobile Number</span>
                    </label>
                    <label className="flex items-center gap-2 p-1.5 rounded border border-border/50 bg-background cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="checkbox-member-visible-email"
                        checked={visibleEmail}
                        onChange={(e) => setVisibleEmail(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-border text-primary"
                      />
                      <span>Email Address</span>
                    </label>
                    <label className="flex items-center gap-2 p-1.5 rounded border border-border/50 bg-background cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="checkbox-member-visible-address"
                        checked={visibleAddress}
                        onChange={(e) => setVisibleAddress(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-border text-primary"
                      />
                      <span>Residential Address</span>
                    </label>
                    <label className="flex items-center gap-2 p-1.5 rounded border border-border/50 bg-background cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="checkbox-member-visible-churchRole"
                        checked={visibleChurchRole}
                        onChange={(e) => setVisibleChurchRole(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-border text-primary"
                      />
                      <span>Ministry Role</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Tab 3: Household Unit & Nepali Address */}
          <TabsContent value="household" className="space-y-4 pt-1">
            {/* Household Selection */}
            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">Household Assignment</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: "new", label: "New Household", hint: "Create family unit" },
                  { value: "existing", label: "Existing Household", hint: "Join family unit" },
                  { value: "none", label: "Independent", hint: "No household card" },
                ].map((opt) => (
                  <button
                    type="button"
                    key={opt.value}
                    onClick={() => setHouseholdMode(opt.value as any)}
                    className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all ${
                      householdMode === opt.value
                        ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary/30"
                        : "border-border bg-card text-muted-foreground hover:bg-muted/50"
                    }`}
                  >
                    <span className="text-xs">{opt.label}</span>
                    <span className="text-[10px] text-muted-foreground">{opt.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            {householdMode === "new" && (
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  New Household Name
                </label>
                <Input
                  value={newFamilyName}
                  onChange={(e) => setNewFamilyName(e.target.value)}
                  placeholder={lastName ? `${lastName} Family Household` : "e.g. Gurung Household"}
                  className="text-xs"
                />
              </div>
            )}

            {householdMode === "existing" && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-foreground block">
                    Select Existing Church Household <span className="text-destructive">*</span>
                  </label>
                  {isLoadingFamilies && (
                    <span className="text-[10px] text-muted-foreground animate-pulse">
                      Loading households...
                    </span>
                  )}
                </div>
                <select
                  value={familyId}
                  onChange={(e) => setFamilyId(e.target.value)}
                  disabled={isLoadingFamilies}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
                >
                  <option value="">
                    {isLoadingFamilies
                      ? "-- Loading Church Households... --"
                      : availableFamilies.length === 0
                      ? "-- No Registered Households Found --"
                      : "-- Choose Family Household --"}
                  </option>
                  {availableFamilies.map((f) => (
                    <option key={f.id} value={f.id}>
                      {`${f.name} (${f.memberCount || 0} members)`}
                    </option>
                  ))}
                </select>
                {!isLoadingFamilies && availableFamilies.length === 0 && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    No registered households found yet. Switch to &ldquo;New Household&rdquo; to establish one.
                  </p>
                )}
              </div>
            )}

            {householdMode !== "none" && (
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Role Inside Household
                </label>
                <select
                  value={familyRole}
                  onChange={(e) => setFamilyRole(e.target.value as any)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
                >
                  <option value="HEAD">Head of Household</option>
                  <option value="SPOUSE">Spouse</option>
                  <option value="CHILD">Child / Dependent</option>
                  <option value="PARENT">Parent / Elder</option>
                  <option value="SIBLING">Sibling</option>
                  <option value="RELATIVE">Relative / Dependent</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            )}

            {/* Nepali Administrative Address */}
            <div className="pt-2 border-t border-border space-y-3">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Nepali Administrative Address</span>
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1">Province</label>
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="Koshi">Koshi Province</option>
                    <option value="Madhesh">Madhesh Province</option>
                    <option value="Bagmati">Bagmati Province</option>
                    <option value="Gandaki">Gandaki Province</option>
                    <option value="Lumbini">Lumbini Province</option>
                    <option value="Karnali">Karnali Province</option>
                    <option value="Sudurpashchim">Sudurpashchim Province</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1">District</label>
                  <Input
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Kathmandu, Kaski, Lalitpur"
                    className="text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1">Municipality</label>
                  <Input
                    value={municipality}
                    onChange={(e) => setMunicipality(e.target.value)}
                    placeholder="e.g. Kathmandu Metro"
                    className="text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1">Ward No.</label>
                  <Input
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                    placeholder="e.g. 3"
                    className="text-xs"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground block mb-1">Tole / Street</label>
                  <Input
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="e.g. Maharajgunj Marg"
                    className="text-xs"
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Tab 4: Immediate Kinship Connections */}
          <TabsContent value="kinship" className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-foreground block">
                  Connect Relatives During Registration
                </span>
                <span className="text-[11px] text-muted-foreground">
                  Link parents, children, spouse, or siblings already registered in the directory.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addRelationshipDraft}
                className="gap-1.5 text-xs h-7"
              >
                <Plus className="h-3 w-3" />
                <span>Add Link</span>
              </Button>
            </div>

            {initialRelationships.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground bg-muted/10">
                No immediate family links added. You can also link relatives anytime from the Interactive Family Tree canvas.
              </div>
            ) : (
              <div className="space-y-2.5">
                {initialRelationships.map((rel, idx) => (
                  <div
                    key={rel.key}
                    className="flex flex-col sm:flex-row items-center gap-2 p-2.5 rounded-xl border border-border bg-card shadow-xs"
                  >
                    <select
                      value={rel.type}
                      onChange={(e) => {
                        const val = e.target.value as any;
                        setInitialRelationships((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, type: val } : r))
                        );
                      }}
                      className="w-full sm:w-36 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                    >
                      <option value="PARENT">Child of (Parent)</option>
                      <option value="CHILD">Parent of (Child)</option>
                      <option value="SPOUSE">Spouse of</option>
                      <option value="SIBLING">Sibling of</option>
                    </select>

                    <select
                      value={rel.relatedMemberId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setInitialRelationships((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, relatedMemberId: val } : r))
                        );
                      }}
                      className="w-full sm:flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-foreground"
                    >
                      <option value="">-- Choose Congregant --</option>
                      {availableMembers
                        .slice()
                        .sort((a, b) => {
                          const aFam = familyId && a.familyId === familyId ? 1 : 0;
                          const bFam = familyId && b.familyId === familyId ? 1 : 0;
                          return bFam - aFam;
                        })
                        .map((m) => {
                          const isHousehold = Boolean(familyId && m.familyId === familyId);
                          const roleTag = m.familyRole ? ` - ${m.familyRole}` : "";
                          const tag = isHousehold ? ` [Household${roleTag}]` : "";
                          const name = m.fullName || `${m.firstName || ""} ${m.lastName || ""}`.trim();
                          return (
                            <option key={m.id} value={m.id}>
                              {`${name}${tag} (${m.memberCode || "Member"})`}
                            </option>
                          );
                        })}
                    </select>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeRelationshipDraft(rel.key)}
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        <ModalFooter className="flex items-center justify-between pt-3 border-t border-border">
          <div className="text-[11px] text-muted-foreground">
            {activeTab === "personal" && "Next: Sacraments & Membership milestones"}
            {activeTab === "sacraments" && "Next: Household card & Nepali address"}
            {activeTab === "household" && "Next: Immediate kinship connections"}
            {activeTab === "kinship" && "Ready to save new congregant profile"}
          </div>

          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Registering..." : "Save Congregant Record"}
            </Button>
          </div>
        </ModalFooter>
      </form>
    </Modal>
  );
}

