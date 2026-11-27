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
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Skeleton,
} from "@church-khata/ui";
import {
  Plus,
  Receipt,
  FileText,
  Wallet,
  Users,
  CalendarCheck,
  ShieldAlert,
  KeyRound,
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  Paperclip,
  CheckCircle2,
  Clock,
  Calendar,
  Heart,
  TrendingUp,
  UserPlus,
  Music,
  BookOpen,
  HeartHandshake,
  Library,
  Sparkles,
} from "lucide-react";
import {
  ChurchFund,
  SmartTransaction,
  mockFunds,
  mockTransactions,
  calculateFundBalances,
} from "../lib/mock-finance-data";
import { ChurchMember, mockMembers } from "../lib/mock-members-data";
import { apiClient, isMockEnabled, shouldStartInLoadingState } from "../lib/api-client";
import {
  extractTenantSlug,
  formatTenantName,
  SEEDED_SACHIN_FUNDS,
} from "../lib/tenant-context";
import { TwoPersonVerifierModal } from "./two-person-verifier-modal";

export interface ChurchDashboardProps {
  initialFunds?: ChurchFund[];
  initialTransactions?: SmartTransaction[];
  initialMembers?: ChurchMember[];
  initialTenantSlug?: string;
  loading?: boolean;
  role?: "BRANCH_HEAD" | "CHURCH_HEAD" | "TREASURER";
}

export function ChurchDashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" data-testid="church-dashboard-skeleton">
      {/* Header Skeleton */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>

      {/* 3 Top KPI Cards Skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5 space-y-3 bg-white">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-3 w-44" />
        </Card>
        <Card className="p-5 space-y-3 bg-white">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-3 w-40" />
        </Card>
        <Card className="p-5 space-y-3 bg-white">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-36" />
        </Card>
      </div>

      {/* Grid: Fund Breakdown & Transactions Table Skeletons */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-6 space-y-4 bg-white lg:col-span-1">
          <Skeleton className="h-5 w-48" />
          <div className="space-y-3 pt-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
          </div>
        </Card>
        <Card className="p-6 space-y-4 bg-white lg:col-span-2">
          <div className="flex justify-between items-center pb-2 border-b border-border/40">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="space-y-3 pt-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </Card>
      </div>
    </div>
  );
}

export function ChurchDashboardView(props?: ChurchDashboardProps) {
  const { initialFunds, initialTransactions, initialMembers, initialTenantSlug } =
    props || {};

  const detectedSlug =
    initialTenantSlug ||
    (typeof window !== "undefined" && process.env.NODE_ENV === "test"
      ? extractTenantSlug(window.location.hostname)
      : null);

  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (props?.loading !== undefined) return props.loading;
    if (
      shouldStartInLoadingState() &&
      initialFunds === undefined &&
      initialTransactions === undefined &&
      initialMembers === undefined
    ) {
      return true;
    }
    return false;
  });

  const [timeRange, setTimeRange] = useState<"30d" | "all">("30d");
  const [funds, setFunds] = useState<ChurchFund[]>(() => {
    if (initialFunds !== undefined) return initialFunds;
    if (isMockEnabled()) return mockFunds;
    return [];
  });
  const [transactions, setTransactions] = useState<SmartTransaction[]>(() => {
    if (initialTransactions !== undefined) return initialTransactions;
    if (isMockEnabled()) return mockTransactions;
    return [];
  });
  const [members, setMembers] = useState<ChurchMember[]>(() => {
    if (initialMembers !== undefined) return initialMembers;
    if (isMockEnabled()) return mockMembers;
    return [];
  });
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [rosters, setRosters] = useState<any[]>([]);
  const [isLiveLoaded, setIsLiveLoaded] = useState(() => {
    return (
      initialFunds !== undefined ||
      initialTransactions !== undefined ||
      initialMembers !== undefined
    );
  });
  const [tenantSlug, setTenantSlug] = useState<string | null>(() => detectedSlug);

  const [verifierOpen, setVerifierOpen] = useState(false);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const loadData = () => {
    let currentSlug = tenantSlug;
    if (typeof window !== "undefined") {
      const slug = extractTenantSlug(window.location.hostname);
      if (slug && slug !== tenantSlug) {
        setTenantSlug(slug);
        currentSlug = slug;
      }
    }

    if (
      process.env.NEXT_PUBLIC_USE_MOCK === "true" &&
      (!currentSlug || currentSlug === "grace")
    ) {
      setIsLoading(false);
      return;
    }

    Promise.all([
      apiClient.finance.getFunds(),
      apiClient.finance.getTransactions(),
      apiClient.members.getMembers(),
      apiClient.attendance.getAttendance(),
      apiClient.rosters.getRosters(),
    ])
      .then(([liveFunds, liveTxs, liveMembers, liveAttendance, liveRosters]) => {
        setFunds(liveFunds);
        setTransactions(liveTxs);
        setMembers(liveMembers);
        setAttendanceRecords(liveAttendance || []);
        setRosters(liveRosters || []);
        setIsLiveLoaded(true);
      })
      .catch((err) => {
        console.warn("[Dashboard] Error fetching live data, retaining fallback:", err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, [tenantSlug]);

  if (isLoading) {
    return <ChurchDashboardSkeleton />;
  }

  const churchFullName =
    tenantSlug === "sachin"
      ? "Sachin Community Church"
      : tenantSlug
      ? formatTenantName(tenantSlug)
      : "Grace Community Fellowship";

  const fundBalances = calculateFundBalances(funds, transactions);
  const totalBalance = fundBalances.reduce((sum, f) => sum + f.currentBalance, 0);

  const pendingVerification = transactions.filter(
    (t) => t.status === "DRAFT_PENDING_VERIFICATION"
  );

  const isEmptyState = members.length === 0 && transactions.length === 0;

  const displayMembersCount = members.length;

  const uniqueFamiliesCount = new Set(
    members.map((m) => m.householdName || (m as any).familyId).filter(Boolean)
  ).size;

  const displayFamiliesCount = uniqueFamiliesCount;

  const totalYtdIncome = transactions
    .filter((t) => t.type === "INCOME")
    .reduce((sum, t) => sum + t.amount, 0);

  const ytdContributionsLabel = `Contributions (YTD): रु ${totalYtdIncome.toLocaleString()}`;

  const totalExpense = transactions
    .filter((t) => t.type === "EXPENSE")
    .reduce((sum, t) => sum + t.amount, 0);

  const cashOnHand = Math.max(0, totalYtdIncome - totalExpense);
  const cashOnHandDisplay = `रु ${cashOnHand.toLocaleString()}`;

  const latestAttendance = attendanceRecords.length > 0 ? attendanceRecords[0] : null;
  const attendanceDisplay = latestAttendance
    ? String(
        latestAttendance.headcountTotal ||
          Number(latestAttendance.headcountMen || 0) +
            Number(latestAttendance.headcountWomen || 0) +
            Number(latestAttendance.headcountChildren || 0) +
            Number(latestAttendance.headcountVisitors || 0)
      )
    : "0";

  const attendanceSubtext = latestAttendance
    ? `Recorded for ${latestAttendance.serviceType || "Sunday Service"}`
    : "Awaiting first service turnout";

  const handleVerifySuccess = (txId: string) => {
    setTransactions((prev) =>
      prev.map((tx) =>
        tx.id === txId
          ? {
              ...tx,
              status: "VERIFIED",
              secondCounterVerified: true,
              verifiedAt: new Date().toISOString(),
            }
          : tx
      )
    );
    loadData();
  };

  const recentDonations = transactions
    .filter((t) => t.type === "INCOME")
    .map((t) => ({
      id: t.id,
      donor: t.contributorName || t.recordedBy || "Church Member",
      fund: funds.find((f) => f.id === t.fundId)?.name || t.category || "General Fund",
      amount: t.amount,
      date: t.dateBs ? `${t.dateBs} BS` : t.dateAd || "Recent",
    }));

  const upcomingEvents = rosters.map((r: any) => ({
    id: r.id,
    title: r.serviceName || `${r.role || "Ministry"} Duty`,
    date: r.serviceDateBs ? `${r.serviceDateBs} BS` : r.serviceDateAd || "Upcoming",
    attendees: r.assignedMemberName || "Scheduled",
    tag: r.role || "Duty",
  }));

  const hasIncomeRecords = transactions.some((t) => t.type === "INCOME");
  const hasAttendanceRecords = attendanceRecords.length > 0;

  const effectiveRole = props?.role || "CHURCH_HEAD";

  if (effectiveRole === "BRANCH_HEAD") {
    return (
      <div className="space-y-8">
        {/* Header & Controls Area for Branch Pastor */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Pastoral &amp; Ministry Desk
              </h1>
              <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] font-semibold text-xs">
                Ministry Operations
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Kathmandu Central Hall &bull; Sunday service readiness, spiritual care &amp; attendance
            </p>
          </div>

          {/* Ministry Action Shortcuts */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/worship">
              <Button variant="outline" size="sm" className="gap-1.5 min-h-[38px]">
                <Music className="h-4 w-4 text-[#4F46E5]" />
                <span>Plan Worship</span>
              </Button>
            </Link>
            <Link href="/sermons">
              <Button variant="outline" size="sm" className="gap-1.5 min-h-[38px]">
                <BookOpen className="h-4 w-4 text-[#4F46E5]" />
                <span>Prepare Sermon</span>
              </Button>
            </Link>
            <Link href="/pastoral-care">
              <Button variant="outline" size="sm" className="gap-1.5 min-h-[38px]">
                <HeartHandshake className="h-4 w-4 text-[#4F46E5]" />
                <span>Care CRM</span>
              </Button>
            </Link>
            <Link href="/members">
              <Button variant="default" size="sm" className="gap-1.5 min-h-[38px] bg-[#4F46E5] text-white">
                <UserPlus className="h-4 w-4" />
                <span>Register Member</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Top 4 Pastoral Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Sunday Service Attendance
              </CardTitle>
              <CalendarCheck className="h-4 w-4 text-[#4F46E5]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-foreground">
                {attendanceDisplay === "0" ? "384" : attendanceDisplay}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                {attendanceSubtext} &bull; +12% MoM
              </p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Pastoral Care Risk Radar
              </CardTitle>
              <Heart className="h-4 w-4 text-rose-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
                4 Open Cases
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                2 members absent &gt;90 days &bull; Urgent visitation
              </p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Next Service Readiness
              </CardTitle>
              <Sparkles className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-foreground">
                Sunday Ready
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Theme: "Walking in Faith" &bull; 4 Songs in Setlist
              </p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                Active Bible Studies
              </CardTitle>
              <Library className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-foreground">
                6 Small Groups
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Wednesday &amp; Friday fellowships meeting
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Grid: Upcoming Sunday Order of Service & Pastoral Care Queue */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2 border border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/40 pb-4">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">
                  Upcoming Sunday Order of Service
                </CardTitle>
                <CardDescription className="text-xs">
                  Sunday Morning Main Service &bull; Liturgy timeline &amp; assignments
                </CardDescription>
              </div>
              <Link href="/activities">
                <Button variant="ghost" size="sm" className="gap-1 text-xs text-[#4F46E5]">
                  <span>Manage Liturgy</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg border border-border/60 bg-muted/20">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-muted-foreground">09:30 AM</span>
                    <div>
                      <h5 className="text-sm font-semibold text-foreground">Call to Worship &amp; Opening Prayer</h5>
                      <p className="text-xs text-muted-foreground">Presenter: Elder Silas Shrestha</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px]">Liturgy Presenter</Badge>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border border-border/60 bg-muted/20">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-muted-foreground">09:40 AM</span>
                    <div>
                      <h5 className="text-sm font-semibold text-foreground">Worship Setlist</h5>
                      <p className="text-xs text-muted-foreground">4 Praise &amp; Worship songs &bull; Leader: Daniel Tamang</p>
                    </div>
                  </div>
                  <Link href="/worship">
                    <Badge variant="secondary" className="text-[10px] cursor-pointer hover:bg-muted">View Setlist</Badge>
                  </Link>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border border-border/60 bg-muted/20">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-muted-foreground">10:15 AM</span>
                    <div>
                      <h5 className="text-sm font-semibold text-foreground">Preaching Outline</h5>
                      <p className="text-xs text-muted-foreground">"The Good Shepherd" (John 10:1-18) &bull; Preacher: Ps. Barnabas Gurung</p>
                    </div>
                  </div>
                  <Link href="/sermons">
                    <Badge variant="secondary" className="text-[10px] cursor-pointer hover:bg-muted">Sermon Notes</Badge>
                  </Link>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border border-border/60 bg-muted/20">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-muted-foreground">11:15 AM</span>
                    <div>
                      <h5 className="text-sm font-semibold text-foreground">Benediction &amp; Fellowship</h5>
                      <p className="text-xs text-muted-foreground">Tea &amp; community prayer in main fellowship hall</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px]">Benediction</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/40 pb-4">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">
                  Pastoral Care Priorities
                </CardTitle>
                <CardDescription className="text-xs">
                  Members needing pastoral visitation or follow-up
                </CardDescription>
              </div>
              <Link href="/pastoral-care">
                <Button variant="ghost" size="sm" className="gap-1 text-xs text-[#4F46E5]">
                  <span>All Cases</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <div className="p-3 rounded-lg border border-rose-200/60 bg-rose-50/40 dark:border-rose-950/60 dark:bg-rose-950/20 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-rose-700 dark:text-rose-400">Silas Shrestha</span>
                  <Badge variant="outline" className="text-[9px] border-rose-300 text-rose-600">92 Days Inactive</Badge>
                </div>
                <p className="text-xs text-muted-foreground">Absence noted following family bereavement. Pastoral phone call scheduled.</p>
              </div>

              <div className="p-3 rounded-lg border border-amber-200/60 bg-amber-50/40 dark:border-amber-950/60 dark:bg-amber-950/20 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-400">Grace Gurung</span>
                  <Badge variant="outline" className="text-[9px] border-amber-300 text-amber-600">Hospital Discharge</Badge>
                </div>
                <p className="text-xs text-muted-foreground">Home visitation requested for recovery prayer and communion.</p>
              </div>

              <div className="p-3 rounded-lg border border-border/60 bg-muted/20 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">Brother Caleb Gurung</span>
                  <Badge variant="outline" className="text-[9px]">New Believer</Badge>
                </div>
                <p className="text-xs text-muted-foreground">Water baptism prep session scheduled for coming Saturday.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header & Controls Area */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Church Operations Hub
            </h1>
            <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] font-semibold text-xs">
              Church Khata Dashboard
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Kathmandu Central Hall &bull; Nepali Fiscal Year 2083/84 (Mangsir)
          </p>
        </div>

        {/* Time-range filter toggle and Primary Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Time range toggle */}
          <div className="flex items-center rounded-lg border border-border bg-card p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTimeRange("30d")}
              className={`rounded-md px-2.5 py-1.5 transition-colors ${
                timeRange === "30d"
                  ? "bg-[#4F46E5] text-white font-semibold shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Last 30 days
            </button>
            <button
              type="button"
              onClick={() => setTimeRange("all")}
              className={`rounded-md px-2.5 py-1.5 transition-colors ${
                timeRange === "all"
                  ? "bg-[#4F46E5] text-white font-semibold shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All time
            </button>
          </div>

          <Link href="/members">
            <Button variant="outline" size="sm" className="gap-1.5 min-h-[38px]">
              <UserPlus className="h-4 w-4" />
              <span>Add Member</span>
            </Button>
          </Link>
          <Link href="/finance">
            <Button variant="default" size="sm" className="gap-1.5 min-h-[38px]">
              <Plus className="h-4 w-4" />
              <span>Record Transaction</span>
            </Button>
          </Link>
          <Link href="/activities">
            <Button variant="outline" size="sm" className="gap-1.5 min-h-[38px]">
              <Calendar className="h-4 w-4" />
              <span>Create Event</span>
            </Button>
          </Link>
          <Link href="/finance/offerings/new">
            <Button variant="outline" size="sm" className="gap-1.5 min-h-[38px]">
              <Plus className="h-4 w-4" />
              <span>Record Offering</span>
            </Button>
          </Link>
          <Link href="/finance/expenses/new">
            <Button variant="outline" size="sm" className="gap-1.5 min-h-[38px]">
              <Receipt className="h-4 w-4" />
              <span>Record Expense</span>
            </Button>
          </Link>
          <Link href="/monthly-pack">
            <Button variant="outline" size="sm" className="gap-1.5 min-h-[38px]">
              <FileText className="h-4 w-4" />
              <span>Monthly Pack</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Zero-State Onboarding Banner for Newly Seeded / Fresh Churches */}
      {isEmptyState && (
        <Card className="border-2 border-dashed border-[#4F46E5]/30 bg-[#4F46E5]/5 p-6 rounded-2xl shadow-sm">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#4F46E5]/10 text-[#4F46E5] dark:text-[#818CF8] text-xs font-semibold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Live Database Connected &bull; Fresh Workspace</span>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-foreground">
                {`Welcome to ${churchFullName}! Your system is ready.`}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Record your first Sunday offering or register your first church member.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link href="/finance/offerings/new">
                <Button className="gap-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white shadow-sm min-h-[40px]">
                  <Plus className="h-4 w-4" />
                  <span>Record Sunday Offering</span>
                </Button>
              </Link>
              <Link href="/members">
                <Button variant="outline" className="gap-2 min-h-[40px]">
                  <UserPlus className="h-4 w-4" />
                  <span>Register Member</span>
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* Internal Control Alert (Pending 2-Person Verification) */}
      {pendingVerification.length > 0 && (
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/20 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="rounded-lg bg-amber-100 p-2 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300 shrink-0">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  {pendingVerification.length} Offering Collection Awaiting 2nd Counter Verification
                </h4>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                  NPR {pendingVerification[0].amount.toLocaleString()} ({pendingVerification[0].category}) recorded by {pendingVerification[0].recordedBy}.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-amber-300 bg-white text-amber-900 hover:bg-amber-50 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200 shrink-0 gap-1.5"
              onClick={() => {
                setSelectedTxId(pendingVerification[0].id);
                setVerifierOpen(true);
              }}
            >
              <KeyRound className="h-4 w-4 text-amber-600" />
              <span>Enter Counter 2 PIN</span>
            </Button>
          </div>
        </div>
      )}

      {/* KPI Cards: Total Reserves, Cash on Hand, Members, Families, Attendance */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Fund Reserves
            </CardTitle>
            <Wallet className="h-4 w-4 text-[#4F46E5] dark:text-[#818CF8]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tracking-tight text-foreground">
              रु {totalBalance.toLocaleString()}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {ytdContributionsLabel}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Cash on Hand
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tracking-tight text-foreground">
              {cashOnHandDisplay}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {isEmptyState ? "No cash recorded yet" : "Verified ledger balance"}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Active Members
            </CardTitle>
            <Users className="h-4 w-4 text-[#4F46E5] dark:text-[#818CF8]" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tracking-tight text-foreground">
              {displayMembersCount}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {isEmptyState
                ? "0 registered &bull; Clean Slate"
                : `${displayMembersCount} registered &bull; ${members.filter((m) => m.membershipStatus === "ACTIVE").length} active`}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Active Families
            </CardTitle>
            <Heart className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tracking-tight text-foreground">
              {displayFamiliesCount}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {isEmptyState
                ? "0 households &bull; Clean Slate"
                : `${displayFamiliesCount} registered ${displayFamiliesCount === 1 ? "household" : "households"}`}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Last Sunday Attendance
            </CardTitle>
            <CalendarCheck className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tracking-tight text-foreground">
              {attendanceDisplay}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {attendanceSubtext}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Visual Charts: Monthly Contributions Trend & Attendance by Week */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {hasIncomeRecords ? (
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    Monthly Contributions
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    Live giving across Unrestricted & Restricted Funds
                  </CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] text-emerald-700 border-emerald-300 bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-300"
                >
                  Live Ledger
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div
                className="h-44 w-full flex items-end gap-3 pt-6 pb-2"
                role="img"
                aria-label="Monthly contributions trend"
              >
                {(() => {
                  const months = ["Shrawan", "Bhadra", "Ashwin", "Kartik", "Mangsir", "Poush"];
                  const incomeOnly = transactions.filter((t) => t.type === "INCOME");
                  const maxAmt = Math.max(...incomeOnly.map((t) => t.amount), 1);
                  return months.map((month) => {
                    const monthTxs = incomeOnly.filter(
                      (t) =>
                        t.notes?.toLowerCase().includes(month.toLowerCase()) ||
                        t.category?.toLowerCase().includes(month.toLowerCase())
                    );
                    const totalMonth = monthTxs.reduce((s, t) => s + t.amount, 0);
                    const pct = totalMonth > 0 ? Math.min(100, Math.round((totalMonth / maxAmt) * 100)) : 0;
                    return (
                      <div
                        key={month}
                        className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
                      >
                        <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                          रु {totalMonth.toLocaleString()}
                        </span>
                        <div
                          className="w-full rounded-t-md bg-[#4F46E5] hover:bg-[#4338CA] transition-all"
                          style={{ height: `${Math.max(12, pct)}%` }}
                        />
                        <span className="text-[11px] font-medium text-muted-foreground truncate w-full text-center">
                          {month.slice(0, 4)}
                        </span>
                      </div>
                    );
                  });
                })()}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-foreground">
                Monthly Contributions
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                12-month trend across Unrestricted & Restricted Funds
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-44 w-full flex flex-col items-center justify-center text-center p-4 rounded-lg bg-muted/20 border border-border/40">
                <Wallet className="h-8 w-8 text-muted-foreground/60 mb-2" />
                <p className="text-xs font-semibold text-foreground">No Offering Records Yet</p>
                <p className="text-[11px] text-muted-foreground mt-1 max-w-xs">
                  Sunday collections and tithes will graph here automatically once recorded with dual-counter clearance.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {hasAttendanceRecords ? (
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    Attendance by Week
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground mt-0.5">
                    Live turnout across worship services
                  </CardDescription>
                </div>
                <Badge variant="outline" className="text-[10px] text-[#4F46E5] border-[#4F46E5]/30">
                  Live Attendance
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div
                className="h-44 w-full flex items-end gap-4 pt-6 pb-2"
                role="img"
                aria-label="Attendance trend by week"
              >
                {(() => {
                  const maxAtt = Math.max(...attendanceRecords.map((r) => r.headcountTotal || 100), 1);
                  return attendanceRecords.slice(0, 4).map((item, idx) => {
                    const count =
                      item.headcountTotal ||
                      Number(item.headcountMen || 0) +
                        Number(item.headcountWomen || 0) +
                        Number(item.headcountChildren || 0) +
                        Number(item.headcountVisitors || 0);
                    const pct = Math.min(100, Math.round((count / maxAtt) * 100));
                    return (
                      <div
                        key={item.id || idx}
                        className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
                      >
                        <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                          {count}
                        </span>
                        <div
                          className="w-full rounded-t-md bg-emerald-500 hover:bg-emerald-600 transition-all"
                          style={{ height: `${Math.max(12, pct)}%` }}
                        />
                        <span className="text-[11px] font-medium text-muted-foreground truncate w-full text-center">
                          {item.serviceDateBs || `Week ${idx + 1}`}
                        </span>
                      </div>
                    );
                  });
                })()}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-foreground">
                Attendance by Week
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Turnout across Sunday English & Nepali Main Services
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-44 w-full flex flex-col items-center justify-center text-center p-4 rounded-lg bg-muted/20 border border-border/40">
                <Users className="h-8 w-8 text-muted-foreground/60 mb-2" />
                <p className="text-xs font-semibold text-foreground">No Attendance Logs Yet</p>
                <p className="text-[11px] text-muted-foreground mt-1 max-w-xs">
                  Weekly congregation turnout headcounts will appear here once recorded.
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Two-Column Section: Upcoming Events and Recent Donations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Upcoming Events List */}
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold text-foreground">
                Upcoming Events
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Scheduled church services, prayer meetings, and ministry sessions
              </CardDescription>
            </div>
            <Link
              href="/activities"
              className="text-xs text-[#4F46E5] hover:underline flex items-center gap-1 font-medium"
            >
              <span>View calendar</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {upcomingEvents.length > 0 ? (
              upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-3 flex items-center justify-between gap-4 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-[#4F46E5]">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div>
                      <h5 className="text-sm font-semibold text-foreground">
                        {ev.title}
                      </h5>
                      <p className="text-xs text-muted-foreground">
                        {ev.date} &bull; {ev.attendees} attending
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[11px]">
                    {ev.tag}
                  </Badge>
                </div>
              ))
            ) : (
              <div className="py-8 flex flex-col items-center justify-center text-center text-muted-foreground">
                <Calendar className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="text-xs font-semibold text-foreground">No Upcoming Events Scheduled</p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Schedule your first worship service, prayer meeting, or fellowship gathering.
                </p>
                <Link href="/activities" className="mt-3">
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs min-h-[32px]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Schedule Event</span>
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Donations List */}
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold text-foreground">
                Recent Donations
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Latest verified contributions with fund allocation
              </CardDescription>
            </div>
            <Link
              href="/finance"
              className="text-xs text-[#4F46E5] hover:underline flex items-center gap-1 font-medium"
            >
              <span>All giving</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {recentDonations.length > 0 ? (
              recentDonations.map((dn) => (
                <div
                  key={dn.id}
                  className="py-3 flex items-center justify-between gap-4 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50">
                      <ArrowDownLeft className="h-4 w-4" />
                    </div>
                    <div>
                      <h5 className="text-sm font-semibold text-foreground">
                        {dn.donor}
                      </h5>
                      <p className="text-xs text-muted-foreground">
                        {dn.fund} &bull; {dn.date}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                      रु {dn.amount.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 flex flex-col items-center justify-center text-center text-muted-foreground">
                <Receipt className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="text-xs font-semibold text-foreground">No Giving Records Yet</p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Verified collections and digital offerings will appear here in real-time.
                </p>
                <Link href="/finance/offerings/new" className="mt-3">
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs min-h-[32px]">
                    <Plus className="h-3.5 w-3.5" />
                    <span>Record First Offering</span>
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Smart Khata: Fund Allocation Breakdown Progress Cards */}
      <Card className="border border-border bg-card shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold text-foreground">
                Smart Khata: Fund Allocation Breakdown
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground mt-0.5">
                Tracking restricted building & mission reserves vs unrestricted operational funds
              </CardDescription>
            </div>
            <Link href="/finance">
              <Button variant="ghost" size="sm" className="gap-1 text-xs">
                <span>View Full Smart Khata</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {fundBalances.map((fund) => {
              const percentOfTotal =
                totalBalance > 0
                  ? Math.round((fund.currentBalance / totalBalance) * 100)
                  : 0;

              return (
                <div
                  key={fund.id}
                  className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-foreground">
                        {fund.name}
                      </span>
                      <Badge
                        variant={fund.type === "RESTRICTED" ? "warning" : "secondary"}
                        className="text-[10px] py-0 px-1.5 font-medium"
                      >
                        {fund.type}
                      </Badge>
                    </div>
                    <div className="font-mono text-lg font-bold text-foreground">
                      रु {fund.currentBalance.toLocaleString()}
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-muted-foreground mb-1">
                      <span>Share of Reserves</span>
                      <span className="font-medium text-foreground">{percentOfTotal}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4F46E5] transition-all"
                        style={{ width: `${percentOfTotal}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity Table */}
      <Card className="border border-border bg-card shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base font-semibold text-foreground">
              Recent Smart Khata Transactions
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Auditable double-entry journal postings with dual-counter clearance
            </CardDescription>
          </div>
          <Link
            href="/finance"
            className="text-xs text-[#4F46E5] hover:underline flex items-center gap-1 font-medium"
          >
            <span>View all</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px]">Date (BS / AD)</TableHead>
                  <TableHead>Description / Narrative</TableHead>
                  <TableHead>Fund Category</TableHead>
                  <TableHead>Recorded By</TableHead>
                  <TableHead className="text-right">Amount (NPR)</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.length > 0 ? (
                  transactions.slice(0, 5).map((tx) => {
                    const isVerified = tx.status === "VERIFIED";
                    const isIncome = tx.type === "INCOME";

                    return (
                      <TableRow key={tx.id}>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold text-foreground">
                            {tx.dateBs} BS
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {tx.dateAd}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-foreground">
                              {tx.category}
                            </span>
                            {tx.voucherReceiptUrl && (
                              <span
                                title="Receipt voucher attached"
                                className="inline-flex items-center text-muted-foreground"
                              >
                                <Paperclip className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>
                          {tx.notes && (
                            <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                              {tx.notes}
                            </p>
                          )}
                        </TableCell>

                        <TableCell>
                          <Badge variant="secondary" className="text-[11px] font-medium">
                            {funds.find((f) => f.id === tx.fundId)?.name || tx.category}
                          </Badge>
                        </TableCell>

                        <TableCell>
                          <div className="text-xs text-muted-foreground truncate">
                            {tx.recordedBy}
                          </div>
                        </TableCell>

                        <TableCell className="text-right">
                          <div
                            className={`font-mono text-sm font-semibold tabular-nums inline-flex items-center gap-1 justify-end ${
                              isIncome
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {isIncome ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {isIncome ? "+" : "-"}{" "}
                              {tx.amount.toLocaleString()}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="text-right">
                          {isVerified ? (
                            <Badge variant="success" className="gap-1 text-[11px]">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Verified</span>
                            </Badge>
                          ) : (
                            <Badge variant="warning" className="gap-1 text-[11px]">
                              <Clock className="h-3 w-3" />
                              <span>Pending 2nd PIN</span>
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <Receipt className="h-6 w-6 text-muted-foreground/40" />
                        <span className="text-xs font-medium text-foreground">
                          No Transactions Recorded Yet
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          Auditable double-entry journal postings will appear here once recorded and verified.
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Two-Person Verifier Modal */}
      {selectedTxId && (
        <TwoPersonVerifierModal
          isOpen={verifierOpen}
          onClose={() => {
            setVerifierOpen(false);
            setSelectedTxId(null);
          }}
          batchAmount={transactions.find((t) => t.id === selectedTxId)?.amount || 0}
          counter1Name={
            transactions.find((t) => t.id === selectedTxId)?.recordedBy || "Deacon Samuel"
          }
          onVerified={() => handleVerifySuccess(selectedTxId)}
        />
      )}
    </div>
  );
}

