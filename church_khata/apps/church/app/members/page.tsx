"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Button,
  Badge,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  Modal,
  Skeleton,
} from "@church-khata/ui";
import {
  Search,
  UserPlus,
  GitFork,
  Crown,
  MapPin,
  Users,
  UserCheck,
  UserMinus,
  Sparkles,
  ArrowUpRight,
  Eye,
  AlertCircle,
} from "lucide-react";
import {
  mockMembers,
  ChurchMember,
  getBranchMembers,
  isMemberInActiveBranch,
} from "../../lib/mock-members-data";
import { apiClient, isMockEnabled, isMockOrTest } from "../../lib/api-client";
import { extractTenantSlug } from "../../lib/tenant-context";
import { AddMemberDialog } from "../../components/members/add-member-dialog";
import { useBranchContext } from "../../lib/branch-context";
import { getBranchPolicy, subscribeBranchPolicy } from "../../lib/branch-visibility-store";
import { Lock } from "lucide-react";

export default function MembersDirectoryPage() {
  const { currentRole, activeBranchId, branches } = useBranchContext();
  const [policy, setPolicy] = useState(() =>
    activeBranchId && activeBranchId !== "ALL"
      ? getBranchPolicy(activeBranchId)
      : null
  );

  const [isLoading, setIsLoading] = useState(!isMockOrTest());
  const [membersError, setMembersError] = useState<string | null>(null);
  const loadSeqRef = React.useRef(0);
  const [members, setMembers] = useState<ChurchMember[]>(() => {
    if (isMockOrTest()) return getBranchMembers(activeBranchId, currentRole);
    return [];
  });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);

  const loadMembers = () => {
    const seq = ++loadSeqRef.current;
    setMembersError(null);

    if (activeBranchId && activeBranchId !== "ALL") {
      setPolicy(getBranchPolicy(activeBranchId));
    } else {
      setPolicy(null);
    }

    if (isMockOrTest()) {
      setMembers(getBranchMembers(activeBranchId, currentRole));
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    apiClient.members
      .getMembers({ branchId: activeBranchId })
      .then((data) => {
        if (seq !== loadSeqRef.current) return;
        if (Array.isArray(data)) {
          const filtered = data.filter((m: any) => {
            if (!isMemberInActiveBranch(m.branchId, activeBranchId, currentRole)) {
              return false;
            }
            if (currentRole === "CHURCH_HEAD" && m.branchId) {
              try {
                const pol = getBranchPolicy(m.branchId);
                if (pol?.headChurch?.shareMembers === false) {
                  return false;
                }
              } catch {}
            }
            return true;
          });
          setMembers(filtered);
          setMembersError(null);
        }
      })
      .catch((err: any) => {
        if (seq !== loadSeqRef.current) return;
        setMembers([]);
        setMembersError(err?.message || "Failed to load church members.");
      })
      .finally(() => {
        if (seq === loadSeqRef.current) {
          setIsLoading(false);
        }
      });
  };

  useEffect(() => {
    loadMembers();
    const unsub = subscribeBranchPolicy(() => {
      if (activeBranchId && activeBranchId !== "ALL") {
        setPolicy(getBranchPolicy(activeBranchId));
      }
    });
    return () => unsub();
  }, [activeBranchId, currentRole]);

  // Privacy Check: If Head Church selects a branch that restricted member sharing
  const isRestrictedByBranch =
    currentRole === "CHURCH_HEAD" &&
    activeBranchId !== "ALL" &&
    policy?.headChurch?.shareMembers === false;

  if (isRestrictedByBranch) {
    const branchName =
      (branches || []).find((b) => b.id === activeBranchId)?.name || "The selected branch";
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center" data-testid="members-privacy-restricted">
        <Card className="max-w-md p-8 border-border bg-card shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Lock className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Member Directory Restricted
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {`${branchName} has set its member directory to private. Local branch administration has configured privacy settings to restrict central visibility into congregants and family households.`}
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

  const totalMembers = members.length;
  const activeMembers = members.filter((m) => m.membershipStatus === "ACTIVE").length;
  const prospectiveMembers = members.filter((m) => m.membershipStatus === "PROSPECTIVE").length;
  const transferredMembers = members.filter((m) => m.membershipStatus === "TRANSFERRED_OUT").length;

  const filteredMembers = members.filter((m) => {
    const q = search.toLowerCase();
    const matchSearch =
      (m.firstName || "").toLowerCase().includes(q) ||
      (m.lastName || "").toLowerCase().includes(q) ||
      (m.phone || "").includes(search) ||
      (m.householdName || "").toLowerCase().includes(q) ||
      (m.memberCode || "").toLowerCase().includes(q);
    const matchStatus = statusFilter === "ALL" || m.membershipStatus === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Church Member Directory
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Deduplicated profiles, household family tree linkages, and cross-branch sacramental records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/members/family-tree">
            <Button variant="outline" className="gap-2">
              <GitFork className="h-4 w-4" />
              <span>Interactive Family Trees</span>
            </Button>
          </Link>
          <Button onClick={() => setIsRegisterOpen(true)} className="gap-2">
            <UserPlus className="h-4 w-4" />
            <span>Register Member</span>
          </Button>
        </div>
      </div>

      {/* Top 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Congregants
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {totalMembers}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Across all registered households
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Active Members
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <UserCheck className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {activeMembers}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              In full communion and regular fellowship
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Prospective / Inquirers
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {prospectiveMembers}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Under baptism and catechism guidance
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Transferred Out
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <UserMinus className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {transferredMembers}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Relocated with sealed clearance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Directory Card */}
      <Card className="border border-border bg-card">
        <CardHeader className="space-y-4 pb-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Minimalist Search Input */}
            <div className="w-full max-w-sm">
              <Input
                placeholder="Search by name, phone, or household..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                startIcon={<Search className="h-4 w-4" />}
                className="bg-card"
              />
            </div>

            {/* Status Filter Tabs */}
            <Tabs
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full sm:w-auto"
            >
              <TabsList className="bg-muted p-1">
                <TabsTrigger value="ALL">All ({totalMembers})</TabsTrigger>
                <TabsTrigger value="ACTIVE">Active ({activeMembers})</TabsTrigger>
                <TabsTrigger value="PROSPECTIVE">Prospective ({prospectiveMembers})</TabsTrigger>
                <TabsTrigger value="TRANSFERRED_OUT">Transferred ({transferredMembers})</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border bg-muted/40">
                <TableHead className="py-3 px-4 text-xs font-semibold">Member Name & Code</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold">Household Unit</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold">Phone Contact</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold">Branch Location</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold text-right">YTD Giving</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold text-center">Status</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx} className="border-b border-border">
                    <TableCell className="py-3 px-4">
                      <Skeleton className="h-4 w-32 mb-1" />
                      <Skeleton className="h-3 w-16" />
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Skeleton className="h-4 w-28" />
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell className="py-3 px-4">
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell className="py-3 px-4 text-right">
                      <Skeleton className="h-4 w-16 ml-auto" />
                    </TableCell>
                    <TableCell className="py-3 px-4 text-center">
                      <Skeleton className="h-5 w-16 mx-auto rounded-full" />
                    </TableCell>
                    <TableCell className="py-3 px-4 text-right">
                      <Skeleton className="h-8 w-16 ml-auto" />
                    </TableCell>
                  </TableRow>
                ))
              ) : membersError ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-40 text-center py-8">
                    <div
                      role="alert"
                      className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto"
                    >
                      <AlertCircle className="h-8 w-8 text-rose-500 stroke-1" />
                      <span className="font-semibold text-foreground">
                        Unable to Load Members
                      </span>
                      <span className="text-xs text-rose-700 dark:text-rose-300">
                        {membersError}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2 h-8 text-xs"
                        onClick={loadMembers}
                      >
                        Retry
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : filteredMembers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-40 text-center py-8">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                      <Users className="h-8 w-8 text-zinc-400 stroke-1" />
                      <span className="font-semibold text-foreground">No Members Registered Yet</span>
                      <span className="text-xs text-muted-foreground">
                        Your church directory is ready. Add your first congregant or family household to start tracking memberships.
                      </span>
                      <Button
                        size="sm"
                        className="mt-2 h-8 text-xs bg-[#4F46E5] hover:bg-[#4338CA] text-white"
                        onClick={() => setIsRegisterOpen(true)}
                      >
                        <UserPlus className="h-3.5 w-3.5 mr-1" />
                        Register First Member
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredMembers.map((item) => (
                  <TableRow
                    key={item.id}
                    className="border-b border-border transition-colors hover:bg-muted/50"
                  >
                    <TableCell className="py-3 px-4">
                      <div>
                        <Link
                          href={`/members/${item.id}`}
                          className="font-semibold text-sm text-foreground hover:underline"
                        >
                          {item.firstName} {item.lastName}
                        </Link>
                        <span className="text-xs text-muted-foreground font-mono block">
                          {item.memberCode}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-foreground">
                          {item.householdName}
                        </span>
                        {item.isHeadOfHousehold && (
                          <span
                            title="Head of Household"
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                          >
                            <Crown className="h-2.5 w-2.5" />
                            <span>Head</span>
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="py-3 px-4">
                      <span className="font-mono text-xs text-muted-foreground">
                        {item.phone}
                      </span>
                    </TableCell>

                    <TableCell className="py-3 px-4">
                      <div>
                        <span className="text-xs text-foreground block">
                          {item.branchName}
                        </span>
                        {item.currentLocationBadge && (
                          <div className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>{item.currentLocationBadge}</span>
                          </div>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="py-3 px-4 text-right">
                      <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                        {`NPR ${(item.ytdGiving ?? 0).toLocaleString()}`}
                      </span>
                    </TableCell>

                    <TableCell className="py-3 px-4 text-center">
                      <Badge
                        variant={
                          item.membershipStatus === "ACTIVE"
                            ? "success"
                            : item.membershipStatus === "TRANSFERRED_OUT"
                            ? "warning"
                            : "secondary"
                        }
                      >
                        {item.membershipStatus}
                      </Badge>
                    </TableCell>

                    <TableCell className="py-3 px-4 text-right">
                      <Link href={`/members/${item.id}`}>
                        <Button variant="ghost" size="sm" className="h-8 gap-1 px-2.5 text-xs">
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Comprehensive Add Member Dialog */}
      <AddMemberDialog
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        onCreated={(created) => {
          setMembers((prev) => [created, ...prev.filter((m) => m.id !== created.id)]);
          loadMembers();
        }}
      />
    </div>
  );
}
