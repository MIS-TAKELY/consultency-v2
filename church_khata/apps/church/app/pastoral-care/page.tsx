"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Input,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Modal,
} from "@church-khata/ui";
import {
  HeartHandshake,
  AlertTriangle,
  Clock,
  UserCheck,
  Plus,
  Search,
  CheckCircle2,
  Calendar,
  PhoneCall,
  User,
  ShieldAlert,
  Lock,
  AlertCircle,
} from "lucide-react";
import { apiClient, isMockEnabled, isMockOrTest } from "../../lib/api-client";
import { useBranchContext } from "../../lib/branch-context";
import { isMemberInActiveBranch } from "../../lib/mock-members-data";
import { getBranchPolicy, subscribeBranchPolicy } from "../../lib/branch-visibility-store";

interface CareCase {
  id: string;
  memberName: string;
  category: "Visitation" | "Counseling" | "Bereavement" | "Prayer Request";
  status: "Open" | "In Progress" | "Resolved" | "Overdue";
  priority: "Urgent" | "High" | "Normal" | "Low";
  assignedTo: string;
  lastContactDays: number;
  lastContactText: string;
  notes: string;
  branchId?: string;
}

const initialCareCases: CareCase[] = [
  {
    id: "care-1",
    memberName: "Rajendra Shrestha",
    category: "Visitation",
    status: "Open",
    priority: "Urgent",
    assignedTo: "Pastor Anand",
    lastContactDays: 92,
    lastContactText: "92 days ago",
    notes: "Elderly brother recovering from surgery; needs home communion.",
    branchId: "br-ktm-central",
  },
  {
    id: "care-2",
    memberName: "Sarah Gurung",
    category: "Bereavement",
    status: "In Progress",
    priority: "High",
    assignedTo: "Deaconess Mary",
    lastContactDays: 4,
    lastContactText: "4 days ago",
    notes: "Bereavement counseling and meal support schedule.",
    branchId: "br-ktm-central",
  },
  {
    id: "care-3",
    memberName: "Bikram Thapa",
    category: "Counseling",
    status: "Open",
    priority: "Normal",
    assignedTo: "Unassigned",
    lastContactDays: 12,
    lastContactText: "12 days ago",
    notes: "Requested pre-marital guidance counseling.",
    branchId: "br-ktm-central",
  },
  {
    id: "care-4",
    memberName: "Kamala Pariyar",
    category: "Prayer Request",
    status: "Overdue",
    priority: "High",
    assignedTo: "Elder Prem",
    lastContactDays: 45,
    lastContactText: "45 days ago",
    notes: "Overdue monthly hospital check-in visit.",
    branchId: "br-ktm-central",
  },
  {
    id: "care-5",
    memberName: "Timothy Rai",
    category: "Counseling",
    status: "Open",
    priority: "Normal",
    assignedTo: "Ps. Rai",
    lastContactDays: 5,
    lastContactText: "5 days ago",
    notes: "Lalitpur youth discipleship follow-up.",
    branchId: "br-lalitpur",
  },
];

export default function PastoralCarePage(props: {
  params?: any;
  searchParams?: { caseId?: string; [key: string]: any };
}) {
  const { currentRole, activeBranchId, branches } = useBranchContext();
  const initialLogContactCaseId = props?.searchParams?.caseId;
  const [cases, setCases] = useState<CareCase[]>(() => (isMockOrTest() ? initialCareCases : []));
  const [careError, setCareError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmittingCase, setIsSubmittingCase] = useState(false);
  const isSubmittingCaseRef = useRef(false);

  const [policy, setPolicy] = useState(() =>
    activeBranchId && activeBranchId !== "ALL"
      ? getBranchPolicy(activeBranchId)
      : null
  );

  useEffect(() => {
    if (activeBranchId && activeBranchId !== "ALL") {
      setPolicy(getBranchPolicy(activeBranchId));
    } else {
      setPolicy(null);
    }
    const unsub = subscribeBranchPolicy(() => {
      if (activeBranchId && activeBranchId !== "ALL") {
        setPolicy(getBranchPolicy(activeBranchId));
      }
    });
    return () => unsub();
  }, [activeBranchId]);

  const isCareNotesRestricted =
    currentRole === "CHURCH_HEAD" &&
    activeBranchId !== "ALL" &&
    policy?.headChurch?.shareCareNotes === false;

  const branchScopedCases = cases.filter((c) => {
    if (!isMemberInActiveBranch(c.branchId, activeBranchId, currentRole)) {
      return false;
    }
    if (currentRole === "CHURCH_HEAD" && c.branchId) {
      try {
        const p = getBranchPolicy(c.branchId);
        if (p?.headChurch?.shareCareNotes === false) {
          return false;
        }
      } catch {}
    }
    return true;
  });

  const [filter, setFilter] = useState<"ALL" | "MY" | "UNASSIGNED" | "RISK" | "OVERDUE">("ALL");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (isMockOrTest()) {
      setCases(initialCareCases);
      setCareError(null);
      return;
    }
    let mounted = true;
    setCareError(null);
    apiClient.pastoralCare
      .getCases()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setCases(data);
          setCareError(null);
        }
      })
      .catch((err: any) => {
        if (mounted) {
          setCases([]);
          setCareError(err?.message || "Failed to load pastoral care cases.");
        }
      });
    return () => {
      mounted = false;
    };
  }, [activeBranchId, currentRole]);

  // Log contact interaction modal state
  const initialSelected = initialLogContactCaseId
    ? initialCareCases.find((c) => c.id === initialLogContactCaseId) || null
    : null;
  const [logModalOpen, setLogModalOpen] = useState(Boolean(initialSelected));
  const [selectedLogCase, setSelectedLogCase] = useState<CareCase | null>(initialSelected);
  const [logContactDate, setLogContactDate] = useState("2026-11-21");
  const [logContactMethod, setLogContactMethod] = useState("Phone Call");
  const [logContactNotes, setLogContactNotes] = useState("");

  // New Request Form state
  const [newMember, setNewMember] = useState("");
  const [newCategory, setNewCategory] = useState<CareCase["category"]>("Visitation");
  const [newPriority, setNewPriority] = useState<CareCase["priority"]>("Normal");
  const [newAssigned, setNewAssigned] = useState("Pastor Anand");
  const [newNotes, setNewNotes] = useState("");

  if (isCareNotesRestricted) {
    const branchName =
      (branches || []).find((b) => b.id === activeBranchId)?.name || "The selected branch";
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center" data-testid="care-confidential-restricted">
        <Card className="max-w-md p-8 border-border bg-card shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Lock className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Pastoral Care Records Confidential
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {`Pastoral counseling records are kept strictly confidential by local branch pastors. ${branchName} has restricted pastoral care touchpoints and notes to local pastoral oversight.`}
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <Link href="/settings">
              <Button variant="outline" className="w-full text-xs">
                Inspect Branch Sharing Policy
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const riskCases = branchScopedCases.filter((c) => c.lastContactDays >= 90);
  const openCases = branchScopedCases.filter((c) => c.status !== "Resolved");
  const overdueCases = branchScopedCases.filter((c) => c.status === "Overdue" || c.lastContactDays > 40);

  const filteredCases = branchScopedCases.filter((c) => {
    if (filter === "MY" && c.assignedTo !== "Pastor Anand") return false;
    if (filter === "UNASSIGNED" && c.assignedTo !== "Unassigned") return false;
    if (filter === "RISK" && c.lastContactDays < 90) return false;
    if (filter === "OVERDUE" && c.status !== "Overdue" && c.lastContactDays <= 40) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.memberName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.assignedTo.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreateCase = async () => {
    if (!newMember.trim() || isSubmittingCaseRef.current || isSubmittingCase) return;
    isSubmittingCaseRef.current = true;
    setSubmitError(null);
    setIsSubmittingCase(true);
    const branchId = activeBranchId !== "ALL" ? activeBranchId : undefined;
    try {
      const created = await apiClient.pastoralCare.logCase({
        memberName: newMember.trim(),
        careCategory: newCategory,
        status: "Open",
        priority: newPriority,
        assignedTo: newAssigned,
        confidentialNotes: newNotes,
      });
      const newCase: CareCase = {
        id: created?.id || `care-${Date.now()}`,
        memberName: created?.memberName || newMember.trim(),
        category: (created?.category as CareCase["category"]) || newCategory,
        status: (created?.status as CareCase["status"]) || "Open",
        priority: (created?.priority as CareCase["priority"]) || newPriority,
        assignedTo: created?.assignedTo || newAssigned,
        lastContactDays: typeof created?.lastContactDays === "number" ? created.lastContactDays : 0,
        lastContactText: created?.lastContactText || "Today",
        notes: created?.notes ?? newNotes,
        branchId: created?.branchId || branchId,
      };
      setCases((prev) => [newCase, ...prev]);
      setModalOpen(false);
      setNewMember("");
      setNewNotes("");
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to create pastoral care request.");
    } finally {
      isSubmittingCaseRef.current = false;
      setIsSubmittingCase(false);
    }
  };

  const handleLogContactSave = () => {
    if (!selectedLogCase) return;
    setCases((prev) =>
      prev.map((c) =>
        c.id === selectedLogCase.id
          ? {
              ...c,
              lastContactDays: 0,
              lastContactText: "Today",
              status: c.status === "Overdue" ? "In Progress" : c.status,
              notes: logContactNotes.trim() ? `${logContactNotes.trim()} (${c.notes})` : c.notes,
            }
          : c
      )
    );
    setLogModalOpen(false);
    setSelectedLogCase(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Pastoral Care CRM
            </h1>
            <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] font-semibold text-xs">
              Confidential Ministry
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Confidential member pastoral touchpoints, visitation logs, and CareNote-inspired Risk Radar.
          </p>
        </div>

        <Button
          onClick={() => {
            setSubmitError(null);
            setModalOpen(true);
          }}
          className="gap-2 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>New Care Request</span>
        </Button>
      </div>

      {/* Care Dashboard KPI Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Open Cases
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <HeartHandshake className="h-4 w-4 text-[#4F46E5]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
              {openCases.length}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Active care and counseling interactions
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Risk Radar (90+ Days)
            </CardTitle>
            <div className="rounded-md bg-amber-50 dark:bg-amber-950 p-1.5 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tracking-tight text-amber-600">
              {riskCases.length}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              No pastoral contact in over 90 days
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Overdue Follow-ups
            </CardTitle>
            <div className="rounded-md bg-rose-50 dark:bg-rose-950 p-1.5 text-rose-600">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tracking-tight text-rose-600">
              {overdueCases.length}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Scheduled calls or visits past target date
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Resolved This Month
            </CardTitle>
            <div className="rounded-md bg-emerald-50 dark:bg-emerald-950 p-1.5 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
              18
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Completed counseling & hospital releases
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Risk Radar Alert Banner */}
      {riskCases.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                Risk Radar Alert: {riskCases.length} Congregants Overdue for Care Touchpoint
              </h4>
              <p className="text-xs text-amber-900/80 dark:text-amber-300/80 mt-0.5">
                CareNote protocol requires proactive outreach when no pastoral touchpoint has occurred in 90+ days.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Care Inbox Card with Filters & Search */}
      <Card className="border border-border bg-card shadow-sm">
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant={filter === "ALL" ? "default" : "outline"}
                onClick={() => setFilter("ALL")}
                className="h-8 text-xs"
              >
                All Cases
              </Button>
              <Button
                size="sm"
                variant={filter === "MY" ? "default" : "outline"}
                onClick={() => setFilter("MY")}
                className="h-8 text-xs"
              >
                My Cases
              </Button>
              <Button
                size="sm"
                variant={filter === "UNASSIGNED" ? "default" : "outline"}
                onClick={() => setFilter("UNASSIGNED")}
                className="h-8 text-xs"
              >
                Unassigned
              </Button>
              <Button
                size="sm"
                variant={filter === "RISK" ? "destructive" : "outline"}
                onClick={() => setFilter("RISK")}
                className="h-8 text-xs"
              >
                Risk (90+ days)
              </Button>
              <Button
                size="sm"
                variant={filter === "OVERDUE" ? "default" : "outline"}
                onClick={() => setFilter("OVERDUE")}
                className="h-8 text-xs"
              >
                Overdue
              </Button>
            </div>

            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search member or care note..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {careError && (
            <div
              role="alert"
              className="m-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{careError}</span>
            </div>
          )}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member Name</TableHead>
                  <TableHead>Issue Category</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Assigned To</TableHead>
                  <TableHead>Last Contact</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCases.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                      No pastoral care records matching the current filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCases.map((item) => {
                    const isHighRisk = item.lastContactDays >= 90;

                    return (
                      <TableRow
                        key={item.id}
                        className={isHighRisk ? "bg-amber-50/40 dark:bg-amber-950/20" : undefined}
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-foreground">
                              {item.memberName}
                            </span>
                            {isHighRisk && (
                              <Badge variant="warning" className="text-[10px] py-0 px-1">
                                Risk
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                            {item.notes}
                          </p>
                        </TableCell>

                        <TableCell>
                          <Badge variant="secondary" className="text-[11px]">
                            {item.category}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant={
                              item.priority === "Urgent"
                                ? "destructive"
                                : item.priority === "High"
                                ? "warning"
                                : "outline"
                            }
                            className="text-[11px]"
                          >
                            {item.priority}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <span className="text-xs font-medium text-foreground">
                            {item.status}
                          </span>
                        </TableCell>

                        <TableCell>
                          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5" />
                            <span>{item.assignedTo}</span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <span
                            className={`font-mono text-xs ${
                              isHighRisk
                                ? "text-amber-700 dark:text-amber-400 font-bold"
                                : "text-muted-foreground"
                            }`}
                          >
                            {item.lastContactText}
                          </span>
                        </TableCell>

                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-xs"
                            onClick={() => {
                              setSelectedLogCase(item);
                              setLogContactDate("2026-11-21");
                              setLogContactMethod("Phone Call");
                              setLogContactNotes("");
                              setLogModalOpen(true);
                            }}
                          >
                            Log Contact
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* New Care Request Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          if (isSubmittingCaseRef.current || isSubmittingCase) return;
          setSubmitError(null);
          setModalOpen(false);
        }}
        title="New Pastoral Care Request"
      >
        <div className="space-y-4 py-2">
          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-foreground">Member Name</label>
            <Input
              placeholder="Search or enter congregant name"
              value={newMember}
              onChange={(e) => setNewMember(e.target.value)}
              className="mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Issue Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as any)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option>Visitation</option>
                <option>Counseling</option>
                <option>Bereavement</option>
                <option>Prayer Request</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Priority</label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as any)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option>Normal</option>
                <option>High</option>
                <option>Urgent</option>
                <option>Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Assigned Pastoral Worker</label>
            <select
              value={newAssigned}
              onChange={(e) => setNewAssigned(e.target.value)}
              className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option>Pastor Anand</option>
              <option>Deaconess Mary</option>
              <option>Elder Prem</option>
              <option>Unassigned</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Confidential Pastoral Notes</label>
            <Input
              placeholder="Private details (only accessible to pastoral care team)"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="mt-1"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              disabled={isSubmittingCase}
              onClick={() => {
                if (isSubmittingCaseRef.current || isSubmittingCase) return;
                setSubmitError(null);
                setModalOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button disabled={isSubmittingCase} onClick={handleCreateCase}>
              {isSubmittingCase ? "Saving..." : "Save Request"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Log Contact Interaction Modal */}
      <Modal
        isOpen={logModalOpen}
        onClose={() => {
          setLogModalOpen(false);
          setSelectedLogCase(null);
        }}
        title="Log Pastoral Interaction"
      >
        <div className="space-y-4 py-2">
          {selectedLogCase && (
            <div className="rounded-lg border border-border bg-muted/30 p-2.5 text-xs">
              <span className="font-semibold text-foreground">{selectedLogCase.memberName}</span>
              <span className="text-muted-foreground ml-2">({selectedLogCase.category})</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Interaction Date</label>
              <Input
                type="date"
                value={logContactDate}
                onChange={(e) => setLogContactDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Contact Method</label>
              <select
                value={logContactMethod}
                onChange={(e) => setLogContactMethod(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option>Phone Call</option>
                <option>Home Visit</option>
                <option>Hospital Visit</option>
                <option>Counseling Session</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground">Interaction Notes</label>
            <Input
              placeholder="e.g. Visited at hospital; prayer of healing and recovery shared"
              value={logContactNotes}
              onChange={(e) => setLogContactNotes(e.target.value)}
              className="mt-1"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              onClick={() => {
                setLogModalOpen(false);
                setSelectedLogCase(null);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleLogContactSave}>
              Save Interaction
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

