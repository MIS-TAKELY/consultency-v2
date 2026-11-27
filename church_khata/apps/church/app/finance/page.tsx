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
  Skeleton,
} from "@church-khata/ui";
import {
  Plus,
  Receipt,
  FileSpreadsheet,
  Search,
  Wallet,
  Building2,
  Hammer,
  Globe2,
  User,
  CheckCircle2,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  Paperclip,
  Landmark,
  BookOpen,
  Layers,
} from "lucide-react";
import {
  ChurchFund,
  mockFunds,
  mockTransactions,
  SmartTransaction,
  calculateFundBalances,
} from "../../lib/mock-finance-data";
import { apiClient, isMockEnabled, isMockOrTest, shouldStartInLoadingState } from "../../lib/api-client";
import { UnifiedTransactionDrawer } from "../../components/unified-transaction-drawer";
import { extractTenantSlug } from "../../lib/tenant-context";
import { useBranchContext } from "../../lib/branch-context";
import { getStoredSession } from "../../lib/auth-session";

export default function SmartKhataFinancePage() {
  const branchCtx = useBranchContext();
  const [storedScope, setStoredScope] = useState<{ role: string; branchId: string; branchName?: string } | null>(null);
  const [storedScopeChecked, setStoredScopeChecked] = useState(false);

  // Outside a BranchProvider (e.g. isolated renders), fall back to the stored session after mount
  useEffect(() => {
    if (branchCtx.isProvided) return;
    const stored = getStoredSession();
    if (stored) {
      setStoredScope({
        role: stored.role,
        branchId: stored.assignedBranchId,
        branchName: stored.assignedBranchName,
      });
    }
    setStoredScopeChecked(true);
  }, [branchCtx.isProvided]);

  const effectiveRole = branchCtx.isProvided ? branchCtx.currentRole : storedScope?.role;
  // Branch Heads only ever see and record their own branch's cash book
  const isBranchScoped = effectiveRole === "BRANCH_HEAD";
  const scopedBranchId = isBranchScoped
    ? branchCtx.isProvided
      ? branchCtx.assignedBranchId
      : storedScope?.branchId
    : undefined;
  const transactionBranchId = isBranchScoped
    ? scopedBranchId
    : effectiveRole === "CHURCH_HEAD" &&
        branchCtx.isProvided &&
        branchCtx.activeBranchId &&
        branchCtx.activeBranchId !== "ALL"
      ? branchCtx.activeBranchId
      : undefined;

  // Don't fetch until we know whether the viewer is branch-scoped (prevents an unscoped fetch leaking).
  // Live mode also waits for a real branch UUID: a legacy/mock id (e.g. "br-ktm-central")
  // makes the API reject the request with 403 before the session/branches hydrate.
  const branchScopePending =
    !isMockOrTest() &&
    Boolean(transactionBranchId) &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      transactionBranchId as string
    );
  const scopeResolved =
    (branchCtx.isProvided || storedScopeChecked) && !branchScopePending;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [funds, setFunds] = useState<ChurchFund[]>(() => {
    if (isMockOrTest()) return mockFunds;
    return [];
  });
  const [transactions, setTransactions] = useState<SmartTransaction[]>(() => {
    if (isMockOrTest()) return mockTransactions;
    return [];
  });
  const [selectedFund, setSelectedFund] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const loadSeqRef = useRef(0);

  const loadFinanceData = () =>
    Promise.all([
      apiClient.finance.getFunds(),
      apiClient.finance.getTransactions({ branchId: transactionBranchId }),
    ]);

  const refreshData = () => {
    const seq = ++loadSeqRef.current;
    loadFinanceData()
      .then(([liveFunds, liveTxs]) => {
        if (seq !== loadSeqRef.current) return;
        if (Array.isArray(liveFunds)) {
          setFunds(liveFunds);
        }
        if (Array.isArray(liveTxs)) {
          setTransactions(liveTxs);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (seq === loadSeqRef.current) {
          setIsLoading(false);
        }
      });
  };

  useEffect(() => {
    if (!scopeResolved) return;
    let mounted = true;
    const seq = ++loadSeqRef.current;

    loadFinanceData()
      .then(([liveFunds, liveTxs]) => {
        if (!mounted || seq !== loadSeqRef.current) return;
        if (Array.isArray(liveFunds)) {
          setFunds(liveFunds);
        }
        if (Array.isArray(liveTxs)) {
          setTransactions(liveTxs);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted && seq === loadSeqRef.current) {
          setIsLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeResolved, transactionBranchId]);

  // Branch view: never expose church-wide fund reserves — balances are derived from the
  // branch's own ledger entries only (fund list is used purely for names/tabs).
  const visibleFunds = isBranchScoped ? funds.map((f) => ({ ...f, currentBalance: 0 })) : funds;
  const fundBalances = calculateFundBalances(visibleFunds, transactions);
  const totalBalance = fundBalances.reduce((sum, f) => sum + f.currentBalance, 0);

  const generalFund = fundBalances.find((f) => f.id === "fund-gen");
  const buildingFund = fundBalances.find((f) => f.id === "fund-bld");
  const missionsFund = fundBalances.find((f) => f.id === "fund-mis");

  const filteredTransactions = transactions.filter((t) => {
    const matchFund = selectedFund === "ALL" || t.fundId === selectedFund;
    const matchSearch =
      t.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.fundName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.contributorName && t.contributorName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.notes && t.notes.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.recordedBy && t.recordedBy.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchFund && matchSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {isBranchScoped ? "Smart Khata: Branch Cash Book" : "Smart Khata: Fund Accounting"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isBranchScoped
              ? "Record and review your branch's own offerings and expenses. Church-wide reserves and other branches are not visible."
              : "Real-time fund-tagged cash flows, two-person counter controls, and automated General Ledger."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button onClick={() => setDrawerOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            <span>Record Transaction</span>
          </Button>
          <Link href="/finance/offerings/new">
            <Button variant="outline" className="gap-2">
              <Plus className="h-4 w-4" />
              <span>Record Offering</span>
            </Button>
          </Link>
          <Link href="/finance/expenses/new">
            <Button variant="outline" className="gap-2">
              <Receipt className="h-4 w-4" />
              <span>Record Expense</span>
            </Button>
          </Link>
          <Link href="/finance/opening-balances">
            <Button variant="outline" className="gap-2">
              <Landmark className="h-4 w-4" />
              <span>Opening Balances</span>
            </Button>
          </Link>
          {!isBranchScoped && (
            <Link href="/finance/chart-of-accounts">
              <Button variant="outline" className="gap-2">
                <Layers className="h-4 w-4" />
                <span>Chart of Accounts</span>
              </Button>
            </Link>
          )}
          <Link href="/finance/historical-giving">
            <Button variant="outline" className="gap-2">
              <BookOpen className="h-4 w-4" />
              <span>Old Giving Records</span>
            </Button>
          </Link>
          {!isBranchScoped && (
            <Link href="/finance/reports">
              <Button variant="outline" className="gap-2">
                <FileSpreadsheet className="h-4 w-4" />
                <span>Financial Statements</span>
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Top 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isBranchScoped ? "Branch Net Position" : "Total Fund Reserves"}
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Wallet className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              NPR {totalBalance.toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {isBranchScoped ? "From your branch's verified entries only" : "Across 5 allocated funds"}
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              General Operating
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Building2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              NPR {(generalFund?.currentBalance ?? 0).toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Unrestricted operational liquidity
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Building Project
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Hammer className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              NPR {(buildingFund?.currentBalance ?? 0).toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Restricted capital reserve
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Missions & Outreach
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Globe2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              NPR {(missionsFund?.currentBalance ?? 0).toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Designated gospel outreach
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Ledger Data Card */}
      <Card className="border border-border bg-card">
        <CardHeader className="space-y-4 pb-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Fund Filter Tabs */}
            <Tabs
              value={selectedFund}
              onValueChange={setSelectedFund}
              className="w-full lg:w-auto overflow-x-auto"
            >
              <TabsList className="bg-muted p-1">
                <TabsTrigger value="ALL">All Funds</TabsTrigger>
                {(funds.length > 0 ? funds : isMockEnabled() ? mockFunds : []).map((fund) => (
                  <TabsTrigger key={fund.id} value={fund.id}>
                    {fund.name.replace(" Fund", "")}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {/* Search Input & Item Count */}
            <div className="flex items-center gap-3 w-full lg:w-auto">
              <div className="flex-1 sm:w-72">
                <Input
                  type="text"
                  placeholder="Search category, memo, or witness..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  startIcon={<Search className="h-4 w-4" />}
                />
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {filteredTransactions.length} of {transactions.length} entries
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[140px]">Date (BS / AD)</TableHead>
                <TableHead>Description & Memo</TableHead>
                <TableHead className="w-[160px]">Fund Allocation</TableHead>
                <TableHead className="w-[200px]">Witness & Verifier</TableHead>
                <TableHead className="text-right w-[150px]">Amount (NPR)</TableHead>
                <TableHead className="text-right w-[120px]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <Skeleton className="h-4 w-20 mb-1" />
                      <Skeleton className="h-3 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-36 mb-1" />
                      <Skeleton className="h-3 w-24" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-24 rounded-full" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-28" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Skeleton className="h-4 w-20 ml-auto" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Skeleton className="h-5 w-16 ml-auto rounded-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredTransactions.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="h-40 text-center text-sm text-muted-foreground py-8"
                  >
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                      <Wallet className="h-8 w-8 text-zinc-400 stroke-1" />
                      <span className="font-semibold text-foreground">No Transactions Recorded Yet</span>
                      <span className="text-xs text-muted-foreground">
                        Your general ledger and smart khata are clean. Record your first collection offering or church voucher.
                      </span>
                      <Button
                        size="sm"
                        className="mt-2 h-8 text-xs bg-[#4F46E5] hover:bg-[#4338CA] text-white"
                        onClick={() => setDrawerOpen(true)}
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Record Transaction
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransactions.map((tx) => (
                  <TableRow key={tx.id}>
                    {/* Date */}
                    <TableCell>
                      <div className="font-mono text-xs font-semibold text-foreground">
                        {tx.dateBs} BS
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {tx.dateAd}
                      </div>
                    </TableCell>

                    {/* Description & Memo */}
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-foreground">
                          {tx.category}
                        </span>
                        {tx.contributorName && (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground font-normal">
                            {tx.contributorName}
                          </Badge>
                        )}
                        {tx.voucherReceiptUrl && (
                          <span
                            title="Receipt attached"
                            className="inline-flex items-center text-muted-foreground hover:text-foreground"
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

                    {/* Fund Allocation */}
                    <TableCell>
                      <Badge variant="secondary" className="font-medium text-[11px]">
                        {tx.fundName}
                      </Badge>
                    </TableCell>

                    {/* Witness & Verifier */}
                    <TableCell>
                      <div className="space-y-0.5 text-xs">
                        <div className="flex items-center gap-1.5 text-foreground">
                          <User className="h-3 w-3 text-muted-foreground shrink-0" />
                          <span className="truncate">{tx.recordedBy}</span>
                        </div>
                        {tx.verifiedBy ? (
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="truncate">Verifier: {tx.verifiedBy}</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                            <Clock className="h-3 w-3 shrink-0" />
                            <span>Pending Counter 2</span>
                          </div>
                        )}
                      </div>
                    </TableCell>

                    {/* Amount */}
                    <TableCell className="text-right">
                      <div
                        className={`font-mono text-sm font-semibold tabular-nums inline-flex items-center gap-1 justify-end ${
                          tx.type === "INCOME"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {tx.type === "INCOME" ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {tx.type === "INCOME" ? "+" : "-"} {tx.amount.toLocaleString()}
                        </span>
                      </div>
                    </TableCell>

                    {/* Status */}
                    <TableCell className="text-right">
                      <Badge
                        variant={tx.status === "VERIFIED" ? "success" : "warning"}
                        className="gap-1 capitalize"
                      >
                        {tx.status === "VERIFIED" ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Verified</span>
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3" />
                            <span>Pending</span>
                          </>
                        )}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <UnifiedTransactionDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        existingTransactions={transactions.map((t) => ({
          donor: t.category,
          amount: t.amount,
          date: t.dateAd,
        }))}
        onSuccess={(newTx) => {
          if (newTx.mode === "INKIND") {
            apiClient.finance
              .recordInKind({
                itemDescription: newTx.itemDescription || "In-kind gift",
                donorName: newTx.donor || undefined,
                quantity: newTx.quantity,
                unit: newTx.unit,
                estimatedValue: newTx.estimatedValue ?? null,
                receivedDate: newTx.date,
                notes: newTx.notes,
              })
              .catch(() => {});
            setDrawerOpen(false);
            refreshData();
            return;
          }

          const fundIdMap: Record<string, string> = {
            "Building Fund": "fund-bld",
            "Building Project Fund": "fund-bld",
            "Missions Fund": "fund-mis",
            "Missions & Outreach": "fund-mis",
            "Youth Fellowship Fund": "fund-yth",
            "Youth Ministry": "fund-yth",
            "Benevolence / Welfare Fund": "fund-wlf",
            "Benevolence Fund": "fund-wlf",
          };
          const resolvedFundId = fundIdMap[newTx.fund] || "fund-gen";

          const created: SmartTransaction = {
            id: `tx-new-${Date.now()}`,
            type: newTx.mode,
            fundId: resolvedFundId,
            fundName: newTx.fund,
            category: newTx.category || "General",
            contributorName: newTx.donor || newTx.payee || undefined,
            amount: newTx.amount,
            dateAd: newTx.date,
            dateBs: "2083-08-05",
            fiscalYearBs: "2083/84",
            monthBs: 8,
            recordedBy: "Current User",
            verifiedBy: null,
            status: "DRAFT_PENDING_VERIFICATION",
          };
          setTransactions((prev) => [created, ...prev]);

          if (newTx.mode === "INCOME") {
            apiClient.finance.recordOffering({
              counter1UserId: "current-user",
              counter2UserId: "user-counter2",
              counter2Pin: "1234",
              serviceDateBs: "2083-08-05",
              serviceDateAd: newTx.date,
              cashAmount: newTx.amount,
              digitalAmount: 0,
              fundAllocations: [{ fundId: created.fundId, amount: newTx.amount }],
              memo: (newTx as any).notes,
            }).catch(() => {});
          } else if (newTx.mode === "EXPENSE") {
            apiClient.finance.recordExpense({
              fundId: created.fundId,
              payeeName: newTx.payee || "Vendor",
              amount: newTx.amount,
              category: created.category,
              dateBs: "2083-08-05",
              dateAd: newTx.date,
              recordedByUserId: "current-user",
              memo: (newTx as any).notes,
            }).catch(() => {});
          }

          setDrawerOpen(false);
          refreshData();
        }}
      />
    </div>
  );
}
