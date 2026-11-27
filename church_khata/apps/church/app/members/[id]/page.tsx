"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@church-khata/ui";
import {
  ArrowLeft,
  GitFork,
  ArrowLeftRight,
  Printer,
  Phone,
  Mail,
  Calendar,
  Church,
  Heart,
  Droplets,
  ShieldCheck,
  Crown,
  FileCheck2,
  AlertCircle,
} from "lucide-react";
import { mockMembers, mockRelationships, ChurchMember } from "../../../lib/mock-members-data";
import { apiClient, isMockEnabled, isMockOrTest } from "../../../lib/api-client";
import { RelationshipDialog } from "../../../components/members/relationship-dialog";
import { RelationshipReviewDialog } from "../../../components/members/relationship-review-dialog";
import { TreeMemberItem, FamilyRelationship } from "../../../lib/kinship";
import { useBranchContext } from "../../../lib/branch-context";

export default function MemberProfileDetailPage({ params }: { params: { id: string } }) {
  const { activeBranchId, currentRole, isProvided } = useBranchContext();
  const [member, setMember] = useState<ChurchMember | null>(() =>
    isMockOrTest() ? mockMembers.find((m) => m.id === params.id) || mockMembers[0] : null
  );
  const [allMembers, setAllMembers] = useState<ChurchMember[]>(() =>
    isMockOrTest() ? mockMembers : []
  );
  const [relationships, setRelationships] = useState<FamilyRelationship[]>(() =>
    isMockOrTest() ? (mockRelationships as any) : []
  );
  const [isAddRelOpen, setIsAddRelOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadData = useCallback(() => {
    let active = true;
    const seq = ++loadSeqRef.current;
    const branchScope = isProvided ? activeBranchId : undefined;
    setLoadError(null);

    apiClient.members
      .getMemberById(params.id)
      .then((data) => {
        if (!active || !mountedRef.current || seq !== loadSeqRef.current) return;
        setMember(data ?? null);
      })
      .catch((err: any) => {
        if (!active || !mountedRef.current || seq !== loadSeqRef.current) return;
        setMember(null);
        setLoadError(err?.message || "Failed to load member profile.");
      });

    apiClient.members
      .getMembers({ branchId: branchScope })
      .then((list) => {
        if (!active || !mountedRef.current || seq !== loadSeqRef.current) return;
        if (Array.isArray(list)) setAllMembers(list);
      })
      .catch((err: any) => {
        if (!active || !mountedRef.current || seq !== loadSeqRef.current) return;
        setLoadError((prev) => prev || err?.message || "Failed to load member directory.");
      });

    apiClient.members
      .getFamilyTree(params.id)
      .then((tree) => {
        if (!active || !mountedRef.current || seq !== loadSeqRef.current) return;
        if (tree && Array.isArray(tree.relationships)) {
          setRelationships(tree.relationships);
        }
      })
      .catch((err: any) => {
        if (!active || !mountedRef.current || seq !== loadSeqRef.current) return;
        setLoadError((prev) => prev || err?.message || "Failed to load family lineage.");
      });

    return () => {
      active = false;
    };
  }, [params.id, activeBranchId, currentRole, isProvided]);

  useEffect(() => {
    return loadData();
  }, [loadData]);

  if (!member) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        {loadError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{loadError}</span>
          </div>
        )}
        <Card className="border border-border bg-card p-12 text-center rounded-2xl">
          <h3 className="text-base font-semibold text-foreground">Member Profile</h3>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            Loading member record or no record found for ID: {params.id}.
          </p>
          <Link href="/members">
            <Button size="sm" variant="outline">
              Return to Member Directory
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{loadError}</span>
        </div>
      )}
      {/* Navigation & Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Link href="/members">
            <Button variant="ghost" size="sm" className="h-9 w-9 p-0">
              <ArrowLeft className="h-4 w-4" />
              <span className="sr-only">Back to Directory</span>
            </Button>
          </Link>
          <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary border border-primary/20 font-bold flex items-center justify-center text-lg">
            {member.firstName[0]}
            {member.lastName[0]}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {`${member.firstName} ${member.lastName}`}
              </h1>
              <Badge
                variant={
                  member.membershipStatus === "ACTIVE"
                    ? "success"
                    : member.membershipStatus === "TRANSFERRED_OUT"
                    ? "warning"
                    : "secondary"
                }
              >
                {member.membershipStatus}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Member ID: <span className="font-mono">{member.memberCode}</span> &bull; {member.householdName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/members/family-tree">
            <Button variant="outline" className="gap-2">
              <GitFork className="h-4 w-4" />
              <span>View Family Tree</span>
            </Button>
          </Link>
          <Link href="/transfers">
            <Button variant="outline" className="gap-2">
              <ArrowLeftRight className="h-4 w-4" />
              <span>Initiate Relocation</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Tabs Container */}
      <Tabs defaultValue="details" className="space-y-6">
        <TabsList className="bg-muted p-1">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="giving">Giving & Stewardship</TabsTrigger>
          <TabsTrigger value="family">Family & Kinship</TabsTrigger>
          <TabsTrigger value="transfers">Transfer Actions</TabsTrigger>
        </TabsList>

        {/* Tab 1: Personal & Sacramental Record */}
        <TabsContent value="details" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="md:col-span-2 border border-border bg-card">
              <CardHeader className="pb-3 border-b border-border">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                  Personal & Sacramental Record
                </CardTitle>
                <CardDescription className="text-xs">
                  Official member profile and sacrament milestones
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-muted-foreground block mb-0.5">Phone Contact</span>
                  <span className="font-mono font-medium text-foreground">{member.phone}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-0.5">Email Address</span>
                  <span className="font-medium text-foreground">{member.email || "Not Provided"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-0.5">Date of Birth</span>
                  <span className="font-medium text-foreground">{member.dateOfBirth}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-0.5">Gender</span>
                  <span className="font-medium text-foreground">{member.gender}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-0.5">Water Baptism Date</span>
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    <Droplets className="h-3.5 w-3.5 text-blue-500" />
                    <span>{member.baptismDate || "Not Recorded"}</span>
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-0.5">Branch Affiliation</span>
                  <div className="flex items-center gap-1.5 font-medium text-foreground">
                    <Church className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{member.branchName}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardHeader className="pb-3 border-b border-border">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Heart className="h-4 w-4 text-muted-foreground" />
                  Stewardship Snapshot
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
                  NPR {member.ytdGiving.toLocaleString()}
                </div>
                <p className="text-xs text-muted-foreground">
                  Year-to-date faithful tithes & donations across all church funds.
                </p>
                <div className="pt-2">
                  <Button size="sm" variant="outline" className="w-full gap-2">
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print Contribution Slip</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 2: Giving & Stewardship */}
        <TabsContent value="giving" className="space-y-6">
          <Card className="border border-border bg-card">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
              <div>
                <CardTitle className="text-sm font-semibold">Tithe & Offering Ledger</CardTitle>
                <CardDescription className="text-xs">
                  Cryptographically verified double-entry tithe receipts for fiscal year 2083/84
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" className="gap-2">
                <Printer className="h-3.5 w-3.5" />
                <span>Download Annual Statement</span>
              </Button>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-lg border border-border p-3.5 bg-muted/30">
                  <span className="text-xs text-muted-foreground block">YTD Total Giving</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-foreground">
                    NPR {member.ytdGiving.toLocaleString()}
                  </span>
                </div>
                <div className="rounded-lg border border-border p-3.5 bg-muted/30">
                  <span className="text-xs text-muted-foreground block">General Tithe Ratio</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-foreground">80%</span>
                </div>
                <div className="rounded-lg border border-border p-3.5 bg-muted/30">
                  <span className="text-xs text-muted-foreground block">Building / Designated</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-foreground">20%</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                All donations are verified by two witness counters in accordance with Nepal Trust and Church Khata bylaws.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Family & Kinship */}
        <TabsContent value="family" className="space-y-6">
          <Card className="border border-border bg-card">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <GitFork className="h-4 w-4 text-muted-foreground" />
                Household Kinship Network
              </CardTitle>
              <CardDescription className="text-xs">
                Lineage linkages preserved even across geographical relocations
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg border border-border bg-muted/20 gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">{member.householdName}</span>
                    {member.isHeadOfHousehold && (
                      <Badge variant="outline" className="gap-1 text-xs">
                        <Crown className="h-3 w-3 text-amber-500" />
                        Head of Household
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Branch: {member.branchName}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsAddRelOpen(true)}
                    className="gap-1.5"
                  >
                    <span>Connect Relative</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsReviewOpen(true)}
                    className="gap-1.5"
                  >
                    <span>Review Lineage</span>
                  </Button>
                  <Link href="/members/family-tree">
                    <Button variant="outline" size="sm" className="gap-2">
                      <GitFork className="h-3.5 w-3.5" />
                      <span>Open Interactive Visualizer</span>
                    </Button>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Transfer Actions */}
        <TabsContent value="transfers" className="space-y-6">
          <Card className="border border-border bg-card">
            <CardHeader className="border-b border-border pb-4">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-muted-foreground" />
                Relocation & Branch Clearance
              </CardTitle>
              <CardDescription className="text-xs">
                Permanent cryptographic relocation attestations and certificate history
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {member.currentLocationBadge ? (
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
                  <div className="font-semibold flex items-center gap-1.5 mb-1">
                    <ArrowLeftRight className="h-4 w-4" />
                    Active Relocation Status
                  </div>
                  <p>{member.currentLocationBadge}</p>
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                  <p>This member currently resides at {member.branchName} with zero pending transfer holds.</p>
                </div>
              )}

              <div className="pt-2">
                <Link href="/transfers">
                  <Button variant="outline" className="gap-2">
                    <ArrowLeftRight className="h-4 w-4" />
                    <span>Manage Transfer Clearances</span>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Connect Relationship Dialog */}
      <RelationshipDialog
        isOpen={isAddRelOpen}
        onClose={() => setIsAddRelOpen(false)}
        focalMember={{
          id: member.id,
          fullName: `${member.firstName} ${member.lastName}`,
          phone: member.phone,
        }}
        onSaved={loadData}
      />

      {/* Review & Edit Existing Relationships Dialog */}
      <RelationshipReviewDialog
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        member={{
          id: member.id,
          fullName: `${member.firstName} ${member.lastName}`,
          phone: member.phone,
        }}
        relationships={relationships}
        allMembers={allMembers.map((m) => ({
          id: m.id,
          fullName: `${m.firstName} ${m.lastName}`,
          phone: m.phone,
        }))}
        onSaved={loadData}
        onOpenAddRelationship={() => setIsAddRelOpen(true)}
      />
    </div>
  );
}
