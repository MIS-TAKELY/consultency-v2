"use client";

import React, { useState, useEffect } from "react";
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
  Tabs,
  TabsList,
  TabsTrigger,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@church-khata/ui";
import {
  Globe,
  Building2,
  Users,
  Plus,
  Search,
  Shield,
  Phone,
  Mail,
  MapPin,
  Lock,
  ArrowRight,
  Info,
} from "lucide-react";
import {
  apiClient,
  UmbrellaDirectoryResponse,
  UmbrellaBranch,
  UmbrellaMember,
} from "../../lib/api-client";

export default function UmbrellaDirectoryPage() {
  const [directoryData, setDirectoryData] = useState<UmbrellaDirectoryResponse>({
    umbrella: { headChurchId: "head-church-1", headChurchName: "Central Head Church" },
    branches: [],
    members: [],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"branches" | "members">("branches");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let isMounted = true;
    async function loadDirectory() {
      setIsLoading(true);
      try {
        const data = await apiClient.umbrella.getDirectory();
        if (isMounted && data) {
          setDirectoryData(data);
        }
      } catch (err) {
        console.error("Failed to load umbrella directory", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadDirectory();
    return () => {
      isMounted = false;
    };
  }, []);

  const query = searchQuery.toLowerCase().trim();

  const filteredBranches = (directoryData.branches || []).filter((b) => {
    if (!query) return true;
    return (
      b.name.toLowerCase().includes(query) ||
      (b.city && b.city.toLowerCase().includes(query)) ||
      (b.address && b.address.toLowerCase().includes(query))
    );
  });

  const filteredMembers = (directoryData.members || []).filter((m) => {
    if (!query) return true;
    return (
      m.fullName.toLowerCase().includes(query) ||
      (m.branchName && m.branchName.toLowerCase().includes(query)) ||
      (m.churchRole && m.churchRole.toLowerCase().includes(query))
    );
  });

  const totalBranches = directoryData.branches?.length || 0;
  const totalMembers = directoryData.members?.length || 0;
  const isDirectoryEmpty = totalBranches === 0 && totalMembers === 0;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 flex items-center gap-2">
            <Globe className="w-6 h-6 text-zinc-700" />
            Umbrella Network Directory
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Opted-in directory entries across connected umbrella branches. Non-shared attributes are strictly masked.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/register-branch">
            <Button className="gap-2" data-testid="btn-register-branch-nav">
              <Plus className="w-4 h-4" />
              Register Sub-Branch
            </Button>
          </Link>
        </div>
      </div>

      {/* Umbrella Group Banner */}
      <div className="rounded-lg border border-zinc-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-zinc-100 flex items-center justify-center text-zinc-700 font-semibold border border-zinc-200">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-zinc-400 font-medium uppercase tracking-wider">
              Network Umbrella Group
            </div>
            <div className="text-base font-semibold text-zinc-800">
              {directoryData.umbrella?.headChurchName || "Autonomous Network"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="border-emerald-300 text-emerald-800 bg-emerald-50 text-xs">
            {totalBranches} Visible {totalBranches === 1 ? "Branch" : "Branches"}
          </Badge>
          <Badge variant="outline" className="border-blue-300 text-blue-800 bg-blue-50 text-xs">
            {totalMembers} Visible {totalMembers === 1 ? "Member" : "Members"}
          </Badge>
        </div>
      </div>

      {/* Global Empty State */}
      {isDirectoryEmpty && !isLoading ? (
        <Card className="border-dashed border-zinc-300 bg-zinc-50/50" data-testid="empty-directory-card">
          <CardContent className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400 border border-zinc-200">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-zinc-800">No directory entries found</h3>
            <p className="text-sm text-zinc-500 max-w-md">
              No directory entries found. Umbrella branches or members must explicitly opt-in to appear in this shared directory. All entities default to completely hidden.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link href="/register-branch">
                <Button variant="default" size="sm" className="gap-1.5">
                  <Plus className="w-4 h-4" />
                  Register Sub-Branch
                </Button>
              </Link>
              <Link href="/settings">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Shield className="w-4 h-4" />
                  Configure Branch Opt-In
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Directory Tabs & Content */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                variant={activeTab === "branches" ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveTab("branches")}
                className="gap-2"
                data-testid="tab-branches"
              >
                <Building2 className="w-4 h-4" />
                Opted-In Branches ({filteredBranches.length})
              </Button>
              <Button
                variant={activeTab === "members" ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveTab("members")}
                className="gap-2"
                data-testid="tab-members"
              >
                <Users className="w-4 h-4" />
                Opted-In Members ({filteredMembers.length})
              </Button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <Input
                placeholder="Filter directory..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-sm"
                data-testid="input-directory-search"
              />
            </div>
          </div>

          {activeTab === "branches" ? (
            <Card>
              <CardHeader className="py-4">
                <CardTitle className="text-base">Opted-In Branches</CardTitle>
                <CardDescription>
                  Autonomous branches within this umbrella that have enabled public directory visibility.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Branch Name</TableHead>
                      <TableHead>City / Region</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Email</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredBranches.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-zinc-500 text-sm">
                          No branches match the current search or have opted into directory visibility.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredBranches.map((branch) => (
                        <TableRow key={branch.id} data-testid={`branch-row-${branch.id}`}>
                          <TableCell className="font-medium text-zinc-900">
                            {branch.name}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {branch.city || "—"}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {branch.address || "—"}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {branch.phone || "—"}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {branch.email || "—"}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="py-4">
                <CardTitle className="text-base">Opted-In Members</CardTitle>
                <CardDescription>
                  Congregants across the umbrella network who have consented to appear in the directory.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member Name</TableHead>
                      <TableHead>Home Branch</TableHead>
                      <TableHead>Ministry Role</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Address</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMembers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-zinc-500 text-sm">
                          No members match the current search or have opted into directory visibility.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredMembers.map((member) => (
                        <TableRow key={member.id} data-testid={`member-row-${member.id}`}>
                          <TableCell className="font-medium text-zinc-900">
                            {member.fullName}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {member.branchName || "—"}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {member.churchRole ? (
                              <Badge variant="outline" className="text-xs">
                                {member.churchRole}
                              </Badge>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {member.phone || "—"}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {member.email || "—"}
                          </TableCell>
                          <TableCell className="text-zinc-600">
                            {member.address || "—"}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
