"use client";

import React, { useState, useEffect } from "react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@church-khata/ui";
import {
  Calendar,
  CalendarCheck,
  ArrowLeftRight,
  Plus,
  Check,
  Lock,
  Users,
  Mic,
  BookOpen,
  Tv,
  HandHeart,
  Clock,
  Sparkles,
  Music,
  Video,
} from "lucide-react";
import { mockDutyRosters, DutyRosterItem } from "../../lib/mock-members-data";
import { apiClient, isMockOrTest } from "../../lib/api-client";

interface LiturgyItem {
  id: string;
  time: string;
  title: string;
  category: "PRAYER" | "WORSHIP" | "SCRIPTURE" | "ANNOUNCEMENTS" | "SERMON" | "BENEDICTION";
  presenterName: string;
  roleBadge: string;
  notes?: string;
}

const mockLiturgySchedule: LiturgyItem[] = [
  {
    id: "lit-01",
    time: "09:30 AM",
    title: "Call to Worship & Opening Prayer",
    category: "PRAYER",
    presenterName: "Elder Silas Shrestha",
    roleBadge: "Liturgy Presenter",
    notes: "Opening Psalm reading and congregational invocation",
  },
  {
    id: "lit-02",
    time: "09:40 AM",
    title: "Praise & Worship Gathering",
    category: "WORSHIP",
    presenterName: "Brother Daniel Tamang",
    roleBadge: "Worship Leader",
    notes: "4 Praise and worship songs (Song catalog & setlist)",
  },
  {
    id: "lit-03",
    time: "10:10 AM",
    title: "Scripture Reading",
    category: "SCRIPTURE",
    presenterName: "Priscilla Gurung",
    roleBadge: "Scripture Reader",
    notes: "John 10:1-18 (Nepali & English reading)",
  },
  {
    id: "lit-04",
    time: "10:20 AM",
    title: "Pastoral Prayer & Announcements",
    category: "ANNOUNCEMENTS",
    presenterName: "Barnabas Gurung",
    roleBadge: "MC & Announcements",
    notes: "Welcome first-time visitors, prayer for sick and church families",
  },
  {
    id: "lit-05",
    time: "10:30 AM",
    title: "Sermon: The Good Shepherd",
    category: "SERMON",
    presenterName: "Ps. Barnabas Gurung",
    roleBadge: "Preacher",
    notes: "Expository message with translation assistance",
  },
  {
    id: "lit-06",
    time: "11:15 AM",
    title: "Benediction & Community Fellowship",
    category: "BENEDICTION",
    presenterName: "Elder Silas Shrestha",
    roleBadge: "Benediction",
    notes: "Concluding blessing followed by fellowship tea",
  },
];

export default function ActivitiesAndRostersPage(props: any) {
  const initialTab: "liturgy" | "rosters" =
    props?.initialTab || "rosters";
  const [activeTab, setActiveTab] = useState<"liturgy" | "rosters">(initialTab);
  const [rosters, setRosters] = useState<DutyRosterItem[]>(() => (isMockOrTest() ? mockDutyRosters : []));
  const [liturgySchedule, setLiturgySchedule] = useState<LiturgyItem[]>(() =>
    isMockOrTest() ? mockLiturgySchedule : []
  );
  const [statusFilter, setStatusFilter] = useState("ALL");

  useEffect(() => {
    let mounted = true;
    apiClient.rosters
      .getRosters()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setRosters(data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const totalShifts = rosters.length;
  const confirmedShifts = rosters.filter((r) => r.status === "CONFIRMED").length;
  const swapRequestedShifts = rosters.filter((r) => r.status === "SWAP_REQUESTED").length;

  const filteredRosters = rosters.filter((r) => {
    if (statusFilter === "ALL") return true;
    return r.status === statusFilter;
  });

  const handleApproveSwap = (id: string) => {
    apiClient.rosters
      .requestSwap(id, {
        requestingMemberId: "current-user",
        targetMemberName: "Silas Shrestha",
        reason: "Swap approved by church leadership",
      })
      .catch(() => {});

    setRosters(
      rosters.map((r) =>
        r.id === id ? { ...r, status: "CONFIRMED", swapReason: undefined } : r
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Church Activities &amp; Volunteer Rosters
            </h1>
            <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] text-xs font-semibold">
              Sunday Operations
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Liturgy timeline, Sunday service presenters, AV media team, and volunteer assignments.
          </p>
        </div>

        <Button className="gap-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white">
          <Plus className="h-4 w-4" />
          <span>Add Service Assignment</span>
        </Button>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
        <TabsList className="bg-muted/60 p-1 mb-4">
          <TabsTrigger value="liturgy" className="gap-2 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Sunday Order of Service (Liturgy)</span>
          </TabsTrigger>
          <TabsTrigger value="rosters" className="gap-2 text-xs">
            <Users className="h-3.5 w-3.5" />
            <span>Volunteer Duty Rosters ({totalShifts})</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Liturgy Order of Service */}
        <TabsContent value="liturgy" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Liturgy Timeline */}
            <Card className="lg:col-span-2 border border-border bg-card shadow-sm">
              <CardHeader className="p-5 pb-3 border-b border-border/40 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    Sunday Morning Service Liturgy
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Time-slotted order of worship, scriptures, and speaking assignments
                  </CardDescription>
                </div>
                <Badge variant="secondary" className="font-mono text-xs">
                  09:30 AM &bull; Mangsir 14, 2083
                </Badge>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-border/60">
                  {liturgySchedule.length === 0 ? (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      No service liturgy scheduled yet. Order of service items will appear here.
                    </div>
                  ) : (
                    liturgySchedule.map((item) => (
                      <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/20 transition-colors">
                        <div className="flex items-start sm:items-center gap-3">
                          <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-muted text-foreground shrink-0">
                            {item.time}
                          </span>
                          <div>
                            <h5 className="text-sm font-semibold text-foreground">{item.title}</h5>
                            <p className="text-xs text-muted-foreground mt-0.5">{item.notes}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-medium text-foreground">{item.presenterName}</span>
                          <Badge variant="outline" className="text-[10px] text-[#4F46E5] border-[#4F46E5]/30">
                            {item.roleBadge}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Technical Production Team */}
            <div className="space-y-4">
              <Card className="border border-border bg-card shadow-sm">
                <CardHeader className="p-4 pb-2 border-b border-border/40">
                  <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Tv className="h-4 w-4 text-[#4F46E5]" />
                    <span>AV &amp; Media Projection</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-border/60 bg-muted/20">
                    <div>
                      <span className="text-xs font-semibold text-foreground block">Grace Gurung</span>
                      <span className="text-[10px] text-muted-foreground">ProPresenter &amp; Lyrics Operator</span>
                    </div>
                    <Badge variant="outline" className="text-[9px] text-emerald-600 border-emerald-500/30">Confirmed</Badge>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-border/60 bg-muted/20">
                    <div>
                      <span className="text-xs font-semibold text-foreground block">Timothy Gurung</span>
                      <span className="text-[10px] text-muted-foreground">Sound &amp; Audio Engineer</span>
                    </div>
                    <Badge variant="outline" className="text-[9px] text-emerald-600 border-emerald-500/30">Confirmed</Badge>
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-border/60 bg-muted/20">
                    <div>
                      <span className="text-xs font-semibold text-foreground block">Silas Shrestha</span>
                      <span className="text-[10px] text-muted-foreground">Live Stream &amp; Broadcast</span>
                    </div>
                    <Badge variant="outline" className="text-[9px] text-emerald-600 border-emerald-500/30">Confirmed</Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Volunteer Duty Rosters */}
        <TabsContent value="rosters" className="space-y-6">
          {/* Top 3 KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="border border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Total Roster Shifts
                </CardTitle>
                <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
                  {totalShifts}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Scheduled for upcoming worship gatherings
                </p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Confirmed Assignments
                </CardTitle>
                <div className="rounded-md bg-emerald-50 p-1.5 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
                  <CalendarCheck className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
                  {confirmedShifts}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Volunteers verified for active duty
                </p>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Pending Swap Requests
                </CardTitle>
                <div className="rounded-md bg-amber-50 p-1.5 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
                  <ArrowLeftRight className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-amber-600 dark:text-amber-400">
                  {swapRequestedShifts}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Requires leadership reassignment or sign-off
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Roster Table */}
          <Card className="border border-border bg-card">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">
                  Upcoming Sunday Duty Roster
                </CardTitle>
                <CardDescription className="text-xs">
                  Active assignments across worship, ushers, AV, and hospitality.
                </CardDescription>
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 p-1 text-xs">
                {["ALL", "CONFIRMED", "SWAP_REQUESTED"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setStatusFilter(f)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      statusFilter === f
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {f === "ALL" ? "All Shifts" : f === "CONFIRMED" ? "Confirmed" : "Swaps"}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[140px]">Date (AD / BS)</TableHead>
                      <TableHead>Service</TableHead>
                      <TableHead>Ministry Role</TableHead>
                      <TableHead>Assigned Volunteer</TableHead>
                      <TableHead>Status / Notes</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRosters.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="h-32 text-center text-xs text-muted-foreground py-8">
                          No duty rosters scheduled yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredRosters.map((roster) => (
                        <TableRow key={roster.id}>
                          <TableCell className="font-mono text-xs">
                            <div>{roster.serviceDateAd}</div>
                            <div className="text-muted-foreground">{roster.serviceDateBs} BS</div>
                          </TableCell>
                          <TableCell className="text-xs font-medium">
                            {roster.serviceName}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {roster.role.replace(/_/g, " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs font-medium">
                            {roster.assignedMemberName}
                          </TableCell>
                          <TableCell>
                            {roster.status === "CONFIRMED" ? (
                              <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs">
                                Confirmed
                              </Badge>
                            ) : (
                              <div className="space-y-0.5">
                                <Badge variant="outline" className="border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs">
                                  Swap Requested
                                </Badge>
                                {roster.swapReason && (
                                  <p className="text-[10px] text-muted-foreground truncate max-w-[200px]">
                                    {roster.swapReason}
                                  </p>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {roster.status === "SWAP_REQUESTED" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleApproveSwap(roster.id)}
                                className="text-xs border-amber-300 text-amber-800 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-950/40"
                              >
                                Approve Swap
                              </Button>
                            ) : (
                              <Button size="sm" variant="ghost" disabled className="text-xs opacity-50">
                                Roster Locked
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
