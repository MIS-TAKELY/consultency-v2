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
  Input,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Badge,
} from "@church-khata/ui";
import {
  Users,
  User,
  Sparkles,
  UserPlus,
  ClipboardCheck,
  Check,
  Calendar,
  Layers,
  Lock,
  AlertCircle,
} from "lucide-react";
import {
  mockAttendanceRecords,
  AttendanceRecord,
  getBranchAttendance,
  isMemberInActiveBranch,
} from "../../lib/mock-members-data";
import { apiClient, isMockEnabled, isMockOrTest } from "../../lib/api-client";
import { extractTenantSlug } from "../../lib/tenant-context";
import { useBranchContext } from "../../lib/branch-context";
import { getBranchPolicy, subscribeBranchPolicy } from "../../lib/branch-visibility-store";

export default function AttendancePage() {
  const { currentRole, activeBranchId, branches } = useBranchContext();
  const [policy, setPolicy] = useState(() =>
    activeBranchId && activeBranchId !== "ALL"
      ? getBranchPolicy(activeBranchId)
      : null
  );
  const [records, setRecords] = useState<AttendanceRecord[]>(() => {
    if (isMockOrTest()) return getBranchAttendance(activeBranchId, currentRole);
    return [];
  });
  const [serviceName, setServiceName] = useState("Sunday Morning Worship");
  const [men, setMen] = useState(0);
  const [women, setWomen] = useState(0);
  const [children, setChildren] = useState(0);
  const [visitors, setVisitors] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [attendanceError, setAttendanceError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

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

  useEffect(() => {
    if (isMockOrTest()) {
      setRecords(getBranchAttendance(activeBranchId, currentRole));
      setAttendanceError(null);
      return;
    }
    let mounted = true;
    setAttendanceError(null);
    apiClient.attendance
      .getAttendance()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          const filtered = data.filter((r: any) =>
            isMemberInActiveBranch(r.branchId, activeBranchId, currentRole)
          );
          setRecords(filtered);
          setAttendanceError(null);
        }
      })
      .catch((err: any) => {
        if (mounted) {
          setRecords([]);
          setAttendanceError(err?.message || "Failed to load attendance records.");
        }
      });
    return () => {
      mounted = false;
    };
  }, [activeBranchId, currentRole]);

  // Privacy Check: If Head Church selects a branch that restricted attendance sharing
  const isAttendanceRestricted =
    currentRole === "CHURCH_HEAD" &&
    activeBranchId !== "ALL" &&
    policy?.headChurch?.shareAttendance === false;

  if (isAttendanceRestricted) {
    const branchName =
      (branches || []).find((b) => b.id === activeBranchId)?.name || "The selected branch";
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center" data-testid="attendance-privacy-restricted">
        <Card className="max-w-md p-8 border-border bg-card shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Lock className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Attendance Records Restricted
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {`${branchName} has set its attendance metrics to private. Local branch administration has configured privacy settings to restrict central visibility into worship service headcounts.`}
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

  const total = men + women + children + visitors;
  const latestRecord = records[0] || {
    headcountMen: 0,
    headcountWomen: 0,
    headcountChildren: 0,
    headcountVisitors: 0,
    totalAttendance: 0,
  };

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (total === 0 || isSubmittingRef.current || isSubmitting) return;

    isSubmittingRef.current = true;
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const newRecord: AttendanceRecord = {
        id: `att-${Date.now()}`,
        serviceName,
        serviceDateAd: new Date().toISOString().split("T")[0],
        dateBs: "2083-08-05",
        headcountMen: men,
        headcountWomen: women,
        headcountChildren: children,
        headcountVisitors: visitors,
        totalAttendance: total,
        branchId: activeBranchId !== "ALL" ? activeBranchId : undefined,
      };
      const created = await apiClient.attendance.recordAttendance({
        serviceType: serviceName,
        serviceDateBs: "2083-08-05",
        serviceDateAd: newRecord.serviceDateAd,
        headcountMen: men,
        headcountWomen: women,
        headcountChildren: children,
        headcountVisitors: visitors,
      });
      const savedRecord: AttendanceRecord = {
        ...newRecord,
        id: (created as any)?.id || newRecord.id,
        branchId: (created as any)?.branchId || newRecord.branchId,
      };
      setRecords((prev) => [savedRecord, ...prev]);
      setMen(0);
      setWomen(0);
      setChildren(0);
      setVisitors(0);
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to save attendance record.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Worship Attendance Tracking
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Rapid Sunday headcount logging, demographic breakdowns, and historical attendance logs.
          </p>
        </div>
      </div>

      {/* Top 5 Headcount KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Card className="border border-border bg-card col-span-2 sm:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Attendance
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {latestRecord.totalAttendance}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Latest congregation gathering
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Men
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <User className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {latestRecord.headcountMen}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Adult brothers
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Women
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <User className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {latestRecord.headcountWomen}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Adult sisters
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Children
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {latestRecord.headcountChildren}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Sunday school & youth
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Visitors
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <UserPlus className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {latestRecord.headcountVisitors}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              First-time guests
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Rapid Headcount Form */}
        <Card className="border border-border bg-card">
          <CardHeader className="pb-4 border-b border-border">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
              Rapid Sunday Headcount Entry
            </CardTitle>
            <CardDescription className="text-xs">
              Log service demographics within 30 seconds
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={handleRecord} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Gathering / Service
                </label>
                <Input
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  placeholder="e.g. Sunday Morning Worship"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Men Count"
                  type="number"
                  min="0"
                  value={men}
                  onChange={(e) => setMen(Number(e.target.value))}
                />
                <Input
                  label="Women Count"
                  type="number"
                  min="0"
                  value={women}
                  onChange={(e) => setWomen(Number(e.target.value))}
                />
                <Input
                  label="Children Count"
                  type="number"
                  min="0"
                  value={children}
                  onChange={(e) => setChildren(Number(e.target.value))}
                />
                <Input
                  label="First-Time Visitors"
                  type="number"
                  min="0"
                  value={visitors}
                  onChange={(e) => setVisitors(Number(e.target.value))}
                />
              </div>

              <div className="p-3.5 bg-muted/40 rounded-xl border border-border flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Total Computed Count
                </span>
                <span className="text-2xl font-bold font-mono tabular-nums text-foreground">
                  {total}
                </span>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 flex items-center gap-2"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{submitError}</span>
                </div>
              )}

              <Button type="submit" disabled={isSubmitting} className="w-full gap-2">
                <Check className="h-4 w-4" />
                <span>{isSubmitting ? "Saving..." : "Save Attendance Record"}</span>
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Historical Service Attendance Log */}
        <div className="lg:col-span-2">
          <Card className="border border-border bg-card">
            <CardHeader className="pb-4 border-b border-border">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                Attendance History Log
              </CardTitle>
              <CardDescription className="text-xs">
                Audited worship logs with demographic breakdown
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {attendanceError && (
                <div
                  role="alert"
                  className="m-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 flex items-center gap-2"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{attendanceError}</span>
                </div>
              )}
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border bg-muted/40">
                    <TableHead className="py-3 px-4 text-xs font-semibold">Date (BS / AD)</TableHead>
                    <TableHead className="py-3 px-4 text-xs font-semibold">Service</TableHead>
                    <TableHead className="py-3 px-4 text-xs font-semibold">Demographic Breakdown</TableHead>
                    <TableHead className="py-3 px-4 text-xs font-semibold text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="h-32 text-center text-xs text-muted-foreground py-6"
                      >
                        No attendance logs recorded yet. Use the form on the left to log your first service headcount.
                      </TableCell>
                    </TableRow>
                  ) : (
                    records.map((item) => (
                    <TableRow
                      key={item.id}
                      className="border-b border-border transition-colors hover:bg-muted/50"
                    >
                      <TableCell className="py-3 px-4">
                        <div>
                          <span className="font-semibold text-xs text-foreground block font-mono">
                            {item.dateBs || (item as any).serviceDateBs} BS
                          </span>
                          <span className="text-[11px] text-muted-foreground font-mono">
                            {item.serviceDateAd || (item as any).serviceDate}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="py-3 px-4">
                        <span className="font-medium text-xs text-foreground">
                          {item.serviceName || (item as any).serviceType}
                        </span>
                      </TableCell>

                      <TableCell className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground font-mono">
                            M: {item.headcountMen}
                          </span>
                          <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground font-mono">
                            W: {item.headcountWomen}
                          </span>
                          <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground font-mono">
                            C: {item.headcountChildren}
                          </span>
                          <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground font-mono">
                            V: {item.headcountVisitors}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="py-3 px-4 text-right">
                        <span className="font-mono font-bold text-sm tabular-nums text-foreground">
                          {item.totalAttendance}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
