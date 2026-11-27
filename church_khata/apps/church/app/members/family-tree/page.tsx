"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
} from "@church-khata/ui";
import {
  ArrowLeft,
  GitFork,
  ShieldCheck,
  Users,
  Plus,
  Link2,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import {
  getMemberFamilyTree,
  mockMembers,
  mockRelationships,
  mockFamilies,
  ChurchMember,
  FamilyRelationView,
} from "../../../lib/mock-members-data";
import { apiClient, isMockEnabled, isMockOrTest } from "../../../lib/api-client";
import { FamilyTreeNode } from "../../../components/family-tree-node";
import { InteractiveFamilyTree } from "../../../components/family-tree/interactive-family-tree";
import { RelationshipDialog } from "../../../components/members/relationship-dialog";
import { AddMemberDialog } from "../../../components/members/add-member-dialog";
import { TreeMemberItem, FamilyRelationship } from "../../../lib/kinship";
import { useBranchContext } from "../../../lib/branch-context";

export default function FamilyTreeVisualizerPage() {
  const { activeBranchId, currentRole, isProvided } = useBranchContext();
  const [selectedMemberId, setSelectedMemberId] = useState<string>(() => (isMockOrTest() ? "mem-101" : ""));
  const [allMembers, setAllMembers] = useState<ChurchMember[]>(() => (isMockOrTest() ? mockMembers : []));
  const [allFamilies, setAllFamilies] = useState<any[]>(() => (isMockOrTest() ? mockFamilies : []));
  const [treeData, setTreeData] = useState<{
    head: ChurchMember;
    relations: FamilyRelationView[];
    allMembers?: ChurchMember[];
    relationships?: FamilyRelationship[];
    householdMembers?: ChurchMember[];
  } | null>(() => (isMockOrTest() ? getMemberFamilyTree("mem-101") : null));
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);
  const treeSeqRef = useRef(0);
  const selectedMemberIdRef = useRef(selectedMemberId);
  selectedMemberIdRef.current = selectedMemberId;
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Dialog states
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isAddRelOpen, setIsAddRelOpen] = useState(false);
  const [focalMemberForRel, setFocalMemberForRel] = useState<TreeMemberItem | null>(null);

  const loadFamilyTree = useCallback((memberId: string) => {
    if (!memberId) {
      ++treeSeqRef.current;
      setTreeData(null);
      return;
    }
    const treeSeq = ++treeSeqRef.current;
    apiClient.members
      .getFamilyTree(memberId)
      .then((data) => {
        if (!mountedRef.current || treeSeq !== treeSeqRef.current) return;
        if (data && data.head) {
          setTreeData(data);
          setLoadError(null);
        } else {
          setTreeData(null);
        }
      })
      .catch((err: any) => {
        if (!mountedRef.current || treeSeq !== treeSeqRef.current) return;
        setTreeData(null);
        setLoadError(err?.message || "Failed to load family tree data.");
      });
  }, []);

  const reloadData = useCallback(() => {
    let mounted = true;
    const seq = ++loadSeqRef.current;
    ++treeSeqRef.current;
    const branchScope = isProvided ? activeBranchId : undefined;
    setLoadError(null);

    apiClient.members
      .getMembers({ branchId: branchScope })
      .then((membersList) => {
        if (!mounted || !mountedRef.current || seq !== loadSeqRef.current) return;
        if (Array.isArray(membersList) && membersList.length > 0) {
          setAllMembers(membersList);
          const currentId = selectedMemberIdRef.current;
          const isValidSelection = membersList.some((m) => m.id === currentId);
          const targetId = isValidSelection ? currentId : membersList[0].id;
          selectedMemberIdRef.current = targetId;
          if (targetId !== currentId) {
            setSelectedMemberId(targetId);
          }
          loadFamilyTree(targetId);
        } else {
          ++treeSeqRef.current;
          setAllMembers([]);
          setTreeData(null);
          if (selectedMemberIdRef.current) {
            selectedMemberIdRef.current = "";
            setSelectedMemberId("");
          }
        }
      })
      .catch((err: any) => {
        if (!mounted || !mountedRef.current || seq !== loadSeqRef.current) return;
        ++treeSeqRef.current;
        setAllMembers([]);
        setTreeData(null);
        setLoadError(err?.message || "Failed to load family tree data.");
      });

    apiClient.members
      .getFamilies()
      .then((fams) => {
        if (!mounted || !mountedRef.current || seq !== loadSeqRef.current) return;
        if (Array.isArray(fams)) {
          setAllFamilies(fams);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [activeBranchId, currentRole, isProvided, loadFamilyTree]);

  useEffect(() => {
    return reloadData();
  }, [reloadData]);

  const head = treeData?.head;
  const relations = treeData?.relations || [];

  // Prepare data for the interactive canvas
  const canvasMembers: TreeMemberItem[] = useMemo(() => {
    const list = treeData?.allMembers || allMembers;
    return list.map((m) => ({
      id: m.id,
      memberCode: m.memberCode,
      fullName: m.fullName || `${m.firstName} ${m.lastName}`.trim(),
      firstName: m.firstName,
      lastName: m.lastName,
      phone: m.phone,
      gender: m.gender,
      dob: m.dateOfBirth,
      familyId: m.familyId,
      familyRole: m.familyRole,
      householdName: m.householdName,
      isHeadOfHousehold: m.isHeadOfHousehold,
      membershipStatus: m.membershipStatus,
      branchId: m.branchId,
      branchName: m.branchName,
      locationBadge: m.currentLocationBadge,
      currentLocationBadge: m.currentLocationBadge,
    }));
  }, [treeData, allMembers]);

  const canvasRelationships: FamilyRelationship[] = useMemo(() => {
    if (treeData?.relationships) {
      return treeData.relationships;
    }
    if (isMockOrTest()) {
      return mockRelationships as FamilyRelationship[];
    }
    return [];
  }, [treeData]);

  const handleOpenAddRelationship = (member?: TreeMemberItem) => {
    const target = member || (head ? {
      id: head.id,
      fullName: `${head.firstName} ${head.lastName}`,
    } : null);
    setFocalMemberForRel(target);
    setIsAddRelOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Interactive Family Tree & Kinship Visualizer
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Household groupings, generational linkages, and cross-branch relocation preservation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => handleOpenAddRelationship()}
            className="gap-2"
          >
            <Link2 className="h-4 w-4" />
            <span>Connect Kinship Link</span>
          </Button>

          <Button onClick={() => setIsRegisterOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            <span>Register Family Member</span>
          </Button>

          <Link href="/members">
            <Button variant="ghost" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Directory</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Blueprint Differentiator Banner */}
      <div className="rounded-xl border border-border bg-card p-4.5 text-xs text-foreground flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary shrink-0">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div>
          <span className="font-semibold text-foreground block mb-0.5">
            Family Lineage Guarantee
          </span>
          <p className="text-muted-foreground leading-relaxed">
            When a child or spouse moves to another city or branch (e.g. Timothy Gurung moving to Pokhara), their node remains firmly in their household's lineage with an active location badge. Their sacramental history is never deleted, nor is family unity severed in the system.
          </p>
        </div>
      </div>

      {/* Active Household Switcher Bar */}
      {head && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-card">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Active Focus:
            </span>
            <select
              value={selectedMemberId || (allMembers[0]?.id ?? "")}
              onChange={(e) => {
                const nextId = e.target.value;
                selectedMemberIdRef.current = nextId;
                setSelectedMemberId(nextId);
                setLoadError(null);
                loadFamilyTree(nextId);
              }}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground"
            >
              {allMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {`${m.fullName || `${m.firstName || ""} ${m.lastName || ""}`.trim()} (${m.householdName || "Household"})`}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-muted-foreground flex items-center gap-2">
            <Users className="h-3.5 w-3.5" />
            <span>{`Household: ${head.householdName || "Household"}`}</span>
          </div>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Interactive Pan/Zoom Generational Canvas */}
      {!head ? (
        loadError ? null : (
          <Card className="border border-border bg-card p-12 text-center rounded-2xl">
            <Users className="h-10 w-10 text-muted-foreground stroke-1 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-foreground">No Family Kinship Data Available</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 mb-4">
              No family households or member relationships have been created yet. Register members in your church directory to view interactive household lineages.
            </p>
            <Link href="/members">
              <Button size="sm" className="gap-2">
                <Users className="h-4 w-4" />
                <span>Go to Member Directory</span>
              </Button>
            </Link>
          </Card>
        )
      ) : (
        <div className="space-y-6">
          {/* 1. Advanced Interactive Generational Tree Canvas */}
          <InteractiveFamilyTree
            members={canvasMembers}
            relationships={canvasRelationships}
            householdName={head.householdName}
            onAddRelationship={handleOpenAddRelationship}
          />

          {/* 2. Structured Household Hierarchy Breakdown Card */}
          <Card className="border border-border bg-card p-8 rounded-2xl">
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3.5 py-1 text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                <Users className="h-3.5 w-3.5" />
                <span>{`Household Unit: ${head.householdName}`}</span>
              </div>
            </div>

            {/* Level 1: Head of Household & Spouse */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <div className="w-full max-w-sm">
                <FamilyTreeNode
                  name={`${head.firstName} ${head.lastName}`}
                  relationType="HEAD OF HOUSEHOLD"
                  status={head.membershipStatus}
                  branchName={head.branchName}
                  phone={head.phone}
                  isHead={true}
                />
              </div>

              {relations
                .filter((r) => r.relationType === "SPOUSE")
                .map((spouse) => (
                  <div key={spouse.id} className="w-full max-w-sm">
                    <FamilyTreeNode
                      name={spouse.fullName}
                      relationType="SPOUSE"
                      status={spouse.membershipStatus}
                      branchName={spouse.branchName}
                      phone={spouse.phone}
                    />
                  </div>
                ))}
            </div>

            {/* Tree Branch Connector Line */}
            <div className="flex justify-center my-8">
              <div className="h-10 w-0.5 bg-border" />
            </div>

            {/* Level 2: Children & Relatives */}
            <div className="text-center mb-6">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Children & Relatives
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {relations
                .filter((r) => r.relationType === "CHILD")
                .map((child) => (
                  <FamilyTreeNode
                    key={child.id}
                    name={child.fullName}
                    relationType="CHILD"
                    status={child.membershipStatus}
                    branchName={child.branchName}
                    locationBadge={child.locationBadge}
                    phone={child.phone}
                  />
                ))}
            </div>
          </Card>
        </div>
      )}

      {/* Add Member Dialog */}
      <AddMemberDialog
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        defaultFamilyId={head?.familyId}
        onCreated={() => reloadData()}
      />

      {/* Connect Relationship Dialog */}
      <RelationshipDialog
        isOpen={isAddRelOpen}
        onClose={() => setIsAddRelOpen(false)}
        focalMember={focalMemberForRel}
        onSaved={() => reloadData()}
      />
    </div>
  );
}
