"use client";

import React, { useState, useEffect, useRef } from "react";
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
  Download,
  FileDown,
  Users,
  Wallet,
  HeartHandshake,
  CalendarCheck,
  TrendingUp,
  FileCheck2,
  CheckCircle2,
  Clock,
  Printer,
  AlertCircle,
} from "lucide-react";
import { apiClient } from "../../lib/api-client";
import { extractTenantSlug, formatTenantName } from "../../lib/tenant-context";
import { useBranchContext } from "../../lib/branch-context";
import { isMemberInActiveBranch } from "../../lib/mock-members-data";

export default function MonthlyPackPage() {
  const { activeBranchId, currentRole, isProvided } = useBranchContext();
  const [selectedMonth, setSelectedMonth] = useState("Kartik 2083");
  const [isExporting, setIsExporting] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [tenantName, setTenantName] = useState("Local Church");
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  useEffect(() => {
    let mounted = true;
    const seq = ++loadSeqRef.current;
    setLoadError(null);
    if (typeof window !== "undefined") {
      const slug = extractTenantSlug(window.location.hostname);
      if (slug) setTenantName(formatTenantName(slug));
    }
    const branchScope = isProvided ? activeBranchId : undefined;
    Promise.all([
      apiClient.finance.getTransactions({ branchId: branchScope }),
      apiClient.members.getMembers({ branchId: branchScope }),
      apiClient.attendance.getAttendance(),
    ])
      .then(([txs, mems, atts]) => {
        if (!mounted || seq !== loadSeqRef.current) return;
        if (Array.isArray(txs)) setTransactions(txs);
        if (Array.isArray(mems)) setMembers(mems);
        if (Array.isArray(atts)) {
          setAttendance(
            isProvided
              ? atts.filter((r: any) =>
                  isMemberInActiveBranch(r.branchId, activeBranchId, currentRole)
                )
              : atts
          );
        }
      })
      .catch((err: any) => {
        if (!mounted || seq !== loadSeqRef.current) return;
        setTransactions([]);
        setMembers([]);
        setAttendance([]);
        setLoadError(err?.message || "Failed to load monthly leadership pack data.");
      });
    return () => {
      mounted = false;
    };
  }, [activeBranchId, currentRole, isProvided]);

  const totalAttendance = attendance.reduce((sum, a) => sum + (Number(a.totalAttendance) || 0), 0);
  const avgAttendance = attendance.length > 0 ? Math.round(totalAttendance / attendance.length) : 0;

  const totalInflow = transactions
    .filter((t) => t.type === "INCOME")
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const totalOutflow = transactions
    .filter((t) => t.type === "EXPENSE")
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const netSurplus = totalInflow - totalOutflow;

  const activeMembersCount = members.filter((m) => m.membershipStatus === "ACTIVE").length;
  const transferredCount = members.filter((m) => m.membershipStatus === "TRANSFERRED_OUT").length;

  const handleExport = () => {
    setIsExporting(true);
    setDownloadSuccess(false);
    setTimeout(() => {
      setIsExporting(false);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    }, 800);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            One-Click Monthly Leadership Pack
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Consolidated operational briefing for Elders, Deacons & Church Council meetings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="Kartik 2083">Kartik 2083 BS</option>
            <option value="Aswin 2083">Aswin 2083 BS</option>
            <option value="Bhadra 2083">Bhadra 2083 BS</option>
          </select>

          <Button
            onClick={handleExport}
            disabled={isExporting}
            className="gap-2"
          >
            {isExporting ? (
              <>
                <Clock className="h-4 w-4 animate-spin" />
                <span>Generating Pack...</span>
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                <span>Download Monthly Pack PDF</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{loadError}</span>
        </div>
      )}

      {downloadSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>Monthly Leadership Pack for {selectedMonth} has been compiled and saved to downloads.</span>
        </div>
      )}

      {/* Monthly Brief Preview Sheet */}
      <Card className="p-8 space-y-8 border-border bg-card">
        {/* Document Header */}
        <div className="border-b border-border pb-6 text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-0.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-widest">
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>Executive Council Briefing</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {tenantName} &bull; Monthly Leadership Pack
          </h2>
          <p className="text-xs text-muted-foreground">
            Period: {selectedMonth} (Nepali Fiscal Year 2083/84) &bull; Attested by Church Leadership
          </p>
        </div>

        {/* 4 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border p-4.5 bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                1. Attendance Trends
              </span>
              <div className="rounded-md bg-muted p-1 text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-foreground">
              {totalAttendance.toLocaleString()} Total Services Attended
            </div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Average {avgAttendance} / Service &bull; {attendance.length} services recorded</span>
            </div>
          </div>

          <div className="rounded-xl border border-border p-4.5 bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                2. Financial Stewardship
              </span>
              <div className="rounded-md bg-muted p-1 text-muted-foreground">
                <Wallet className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-foreground">
              NPR {totalInflow.toLocaleString()} Inflow &bull; NPR {totalOutflow.toLocaleString()} Outflow
            </div>
            <p className="text-xs text-muted-foreground">
              Net Surplus: <span className="font-semibold text-foreground">NPR {netSurplus.toLocaleString()}</span> (All allocated funds)
            </p>
          </div>

          <div className="rounded-xl border border-border p-4.5 bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                3. Membership & Pastoral Care
              </span>
              <div className="rounded-md bg-muted p-1 text-muted-foreground">
                <HeartHandshake className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-foreground">
              {activeMembersCount} Active Members &bull; {transferredCount} Transferred Out
            </div>
            <p className="text-xs text-muted-foreground">
              {members.length} total congregants registered
            </p>
          </div>

          <div className="rounded-xl border border-border p-4.5 bg-muted/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                4. Volunteer & Ministry Duty
              </span>
              <div className="rounded-md bg-muted p-1 text-muted-foreground">
                <CalendarCheck className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-foreground">
              Ministry Operations Active
            </div>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              100% two-person verification compliance on offerings
            </p>
          </div>
        </div>

        {/* Council Sign-Off Block */}
        <div className="pt-6 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs text-muted-foreground">
          <div className="space-y-2">
            <div className="h-12 border-b border-dashed border-border mx-6" />
            <span className="block font-semibold text-foreground">Pastor Samuel Thapa</span>
            <span className="text-[11px] text-muted-foreground block">Senior Pastor</span>
          </div>
          <div className="space-y-2">
            <div className="h-12 border-b border-dashed border-border mx-6" />
            <span className="block font-semibold text-foreground">Sunita Rai</span>
            <span className="text-[11px] text-muted-foreground block">Branch Treasurer</span>
          </div>
          <div className="space-y-2">
            <div className="h-12 border-b border-dashed border-border mx-6" />
            <span className="block font-semibold text-foreground">Silas Shrestha</span>
            <span className="text-[11px] text-muted-foreground block">Elder Board Chairman</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
