"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, Button, Input, Badge } from "@church-khata/ui";
import {
  Users,
  Building2,
  Search,
  Shield,
  Phone,
  Mail,
  MapPin,
  Lock,
  ArrowRight,
  UserCheck,
} from "lucide-react";
import {
  memberApiClient,
  UmbrellaDirectoryData,
  UmbrellaDirectoryBranch,
  UmbrellaDirectoryMember,
} from "../../lib/api-client";

export default function MemberDirectoryPage() {
  const [directory, setDirectory] = useState<UmbrellaDirectoryData>({
    umbrella: {
      headChurchId: "org-head-central",
      headChurchName: "Central Head Church",
    },
    branches: [],
    members: [],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"members" | "branches">("members");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    memberApiClient.umbrella
      .getDirectory()
      .then((data) => {
        if (mounted && data) {
          setDirectory(data);
        }
      })
      .catch((err) => {
        console.error("Failed to load umbrella directory", err);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const query = searchQuery.toLowerCase().trim();

  const filteredMembers = (directory.members || []).filter((m) => {
    if (!query) return true;
    return (
      m.fullName.toLowerCase().includes(query) ||
      (m.branchName && m.branchName.toLowerCase().includes(query)) ||
      (m.churchRole && m.churchRole.toLowerCase().includes(query))
    );
  });

  const filteredBranches = (directory.branches || []).filter((b) => {
    if (!query) return true;
    return (
      b.name.toLowerCase().includes(query) ||
      (b.city && b.city.toLowerCase().includes(query)) ||
      (b.address && b.address.toLowerCase().includes(query))
    );
  });

  const totalMembers = directory.members?.length || 0;
  const totalBranches = directory.branches?.length || 0;
  const isDirectoryEmpty = totalMembers === 0 && totalBranches === 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          <span>Umbrella Network Directory</span>
        </h1>
        <p className="text-xs text-muted-foreground">
          Connected fellowship directory for{" "}
          <strong className="text-foreground">
            {directory.umbrella?.headChurchName || "Umbrella Network"}
          </strong>
        </p>
      </div>

      {/* Privacy Notice Callout */}
      <div className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground flex items-center justify-between gap-3 dark:bg-[#12131A] dark:border-[#1E202E]">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            Only members and branches that explicitly opted in are listed.
          </span>
        </div>
        <Link href="/profile" className="text-primary hover:underline font-medium text-xs shrink-0 flex items-center gap-1">
          Privacy Settings
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {/* Global Empty State */}
      {isDirectoryEmpty && !isLoading ? (
        <Card className="p-8 text-center space-y-3 border-dashed border-border bg-muted/10 dark:bg-[#12131A]">
          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
            <Lock className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-sm text-foreground">
            Umbrella Directory is Empty
          </h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Sub-branches and members default to hidden until they explicitly opt in.
            No participants have enabled public directory appearance yet.
          </p>
          <div className="pt-2">
            <Link href="/profile">
              <Button size="sm" variant="outline" className="text-xs">
                Manage My Visibility
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Search & Tabs Controls */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search fellow members or sister churches..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs"
                data-testid="input-member-directory-search"
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant={activeTab === "members" ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveTab("members")}
                className="text-xs font-semibold"
                data-testid="tab-directory-members"
              >
                <Users className="w-3.5 h-3.5 mr-1.5" />
                Fellow Members ({filteredMembers.length})
              </Button>
              <Button
                variant={activeTab === "branches" ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveTab("branches")}
                className="text-xs font-semibold"
                data-testid="tab-directory-branches"
              >
                <Building2 className="w-3.5 h-3.5 mr-1.5" />
                Connected Branches ({filteredBranches.length})
              </Button>
            </div>
          </div>

          {/* Members Tab Content */}
          {activeTab === "members" ? (
            <div className="space-y-2.5">
              {filteredMembers.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground rounded-lg border border-border">
                  No members have opted into public directory visibility in this umbrella group.
                </div>
              ) : (
                filteredMembers.map((member) => (
                  <Card
                    key={member.id}
                    className="p-3.5 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E] space-y-2"
                    data-testid={`directory-member-${member.id}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                          {member.fullName.charAt(0)}
                        </div>
                        <div>
                          <div className="font-semibold text-xs text-foreground">
                            {member.fullName}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {member.branchName || "Network Member"}
                          </div>
                        </div>
                      </div>

                      {member.churchRole && (
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-medium border-border">
                          <UserCheck className="w-3 h-3 mr-1 text-primary" />
                          {member.churchRole}
                        </Badge>
                      )}
                    </div>

                    {/* Visible Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-border/50 text-[11px] text-muted-foreground">
                      {member.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-muted-foreground shrink-0" />
                          <span>{member.phone}</span>
                        </div>
                      )}
                      {member.email && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3 h-3 text-muted-foreground shrink-0" />
                          <span>{member.email}</span>
                        </div>
                      )}
                      {member.address && (
                        <div className="flex items-center gap-1.5 sm:col-span-2">
                          <MapPin className="w-3 h-3 text-muted-foreground shrink-0" />
                          <span>{member.address}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                ))
              )}
            </div>
          ) : (
            /* Branches Tab Content */
            <div className="space-y-2.5">
              {filteredBranches.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground rounded-lg border border-border">
                  No branches have opted into public directory visibility in this umbrella group.
                </div>
              ) : (
                filteredBranches.map((branch) => (
                  <Card
                    key={branch.id}
                    className="p-3.5 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E] space-y-2"
                    data-testid={`directory-branch-${branch.id}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Building2 className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-xs text-foreground">
                            {branch.name}
                          </div>
                          {branch.city && (
                            <div className="text-[11px] text-muted-foreground">
                              {branch.city}
                            </div>
                          )}
                        </div>
                      </div>

                      <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-emerald-300 text-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-300">
                        Network Branch
                      </Badge>
                    </div>

                    {/* Visible Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 border-t border-border/50 text-[11px] text-muted-foreground">
                      {branch.address && (
                        <div className="flex items-center gap-1.5 sm:col-span-2">
                          <MapPin className="w-3 h-3 text-muted-foreground shrink-0" />
                          <span>{branch.address}</span>
                        </div>
                      )}
                      {branch.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-muted-foreground shrink-0" />
                          <span>{branch.phone}</span>
                        </div>
                      )}
                      {branch.email && (
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3 h-3 text-muted-foreground shrink-0" />
                          <span>{branch.email}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
