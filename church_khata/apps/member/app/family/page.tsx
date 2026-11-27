"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, Button, Badge, Skeleton } from "@church-khata/ui";
import { Crown, Heart, User, MapPin, ArrowLeftRight } from "lucide-react";
import { memberApiClient, shouldStartInLoadingState } from "../../lib/api-client";

interface FamilyMemberItem {
  id: string;
  name: string;
  relationship: string;
  status: string;
  branchName: string;
  isRelocated?: boolean;
  relocatedBranchName?: string | null;
}

const defaultFamilyMembers: FamilyMemberItem[] = [
  {
    id: "fam-1",
    name: "Barnabas Gurung (You)",
    relationship: "Head of Household",
    status: "Active",
    branchName: "Kathmandu Central",
  },
  {
    id: "fam-2",
    name: "Priscilla Gurung",
    relationship: "Spouse",
    status: "Active",
    branchName: "Kathmandu Central",
  },
  {
    id: "fam-3",
    name: "Timothy Gurung",
    relationship: "Son • Student",
    status: "Transferred Out",
    branchName: "Pokhara Lakeside Branch",
    isRelocated: true,
    relocatedBranchName: "Pokhara Lakeside Branch",
  },
  {
    id: "fam-4",
    name: "Grace Gurung",
    relationship: "Daughter",
    status: "Active",
    branchName: "Kathmandu Central",
  },
];

export default function MyFamilyPage() {
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [members, setMembers] = useState<FamilyMemberItem[]>(defaultFamilyMembers);

  useEffect(() => {
    let mounted = true;
    memberApiClient.family
      .getFamily()
      .then((data) => {
        if (mounted && data && Array.isArray(data) && data.length > 0) {
          setMembers(data as FamilyMemberItem[]);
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

  const getIcon = (rel: string) => {
    const lower = rel.toLowerCase();
    if (lower.includes("head") || lower.includes("you")) {
      return <Crown className="h-4 w-4" />;
    }
    if (lower.includes("spouse") || lower.includes("wife") || lower.includes("husband")) {
      return <Heart className="h-4 w-4" />;
    }
    return <User className="h-4 w-4" />;
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            My Family Card
          </h1>
          <p className="text-xs text-muted-foreground">
            {`Gurung Household • ${members.length} Linked Family Members`}
          </p>
        </div>
        <Link href="/transfer">
          <Button size="sm" variant="outline" className="text-xs">
            <ArrowLeftRight className="h-3.5 w-3.5 mr-1" />
            Relocation
          </Button>
        </Link>
      </div>

      {/* Family Tree Nodes */}
      <div className="space-y-3">
        {isLoading ? (
          [1, 2, 3].map((i) => (
            <Card key={i} className="p-4 border border-border bg-card animate-pulse">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-8 w-8 rounded-lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            </Card>
          ))
        ) : (
          members.map((member) => {
          const isRelocated =
            member.isRelocated ||
            member.status === "Transferred Out" ||
            member.status === "TRANSFERRED";

          return (
            <Card
              key={member.id}
              className={`p-4 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E] ${
                isRelocated ? "space-y-3" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-foreground">
                    {getIcon(member.relationship)}
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-foreground">
                      {member.name}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {`${member.relationship} • ${member.branchName}`}
                    </p>
                  </div>
                </div>
                <Badge variant={isRelocated ? "warning" : "success"}>
                  {isRelocated ? "Transferred Out" : "Active"}
                </Badge>
              </div>

              {/* Relocated Location Indicator (Blueprint Guarantee) */}
              {isRelocated && (
                <div className="rounded-lg bg-amber-500/10 border border-amber-200/60 p-2.5 text-xs font-medium text-amber-800 dark:bg-amber-950/30 dark:border-amber-900/40 dark:text-amber-300 flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    {`Currently at ${member.relocatedBranchName || "Pokhara Lakeside Branch"}`}
                  </span>
                </div>
              )}
            </Card>
          );
        }))}
      </div>
    </div>
  );
}
