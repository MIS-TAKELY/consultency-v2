"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Button,
  Badge,
} from "@church-khata/ui";
import {
  Download,
  Printer,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import {
  mockFunds,
  mockTransactions,
  calculateFundBalances,
  ChurchFund,
  SmartTransaction,
} from "../../../lib/mock-finance-data";
import { apiClient, isMockEnabled, isMockOrTest } from "../../../lib/api-client";

export default function FinancialReportsPage() {
  const [fiscalYear, setFiscalYear] = useState("2083/84");
  const [funds, setFunds] = useState<ChurchFund[]>(() => (isMockOrTest() ? mockFunds : []));
  const [transactions, setTransactions] = useState<SmartTransaction[]>(() =>
    isMockOrTest() ? mockTransactions : []
  );

  useEffect(() => {
    let mounted = true;
    Promise.all([
      apiClient.finance.getFunds(fiscalYear),
      apiClient.finance.getTransactions(),
    ])
      .then(([liveFunds, liveTxs]) => {
        if (mounted) {
          if (Array.isArray(liveFunds)) setFunds(liveFunds);
          if (Array.isArray(liveTxs)) setTransactions(liveTxs);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [fiscalYear]);

  const fundBalances = calculateFundBalances(funds, transactions, fiscalYear);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Smart Khata: Financial Statements
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Automated Fund Reports, Statement of Activities, and Budget vs. Actual (GAAP & Nepal Standards).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={fiscalYear}
            onChange={(e) => setFiscalYear(e.target.value)}
            className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-xs font-semibold text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
          >
            <option value="2083/84">Fiscal Year 2083/84 BS</option>
            <option value="2082/83">Fiscal Year 2082/83 BS</option>
          </select>
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            <span>Download Audit PDF</span>
          </Button>
        </div>
      </div>

      {/* Statement of Fund Balances */}
      <Card className="border border-border bg-card">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Statement of Financial Position (Fund Balances)</CardTitle>
          <CardDescription>
            Closing fund balances, annual budgets, and year-to-date inflows/outflows for {fiscalYear} BS.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fund Title</TableHead>
                <TableHead className="w-[120px]">Restriction</TableHead>
                <TableHead className="text-right w-[140px]">Annual Budget</TableHead>
                <TableHead className="text-right w-[140px]">YTD Inflow</TableHead>
                <TableHead className="text-right w-[140px]">YTD Outflow</TableHead>
                <TableHead className="text-right w-[160px]">Ending Net Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fundBalances.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-xs text-muted-foreground py-6">
                    No funds configured for the selected fiscal year.
                  </TableCell>
                </TableRow>
              ) : (
                fundBalances.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="font-medium text-sm text-foreground">
                      {item.name}
                    </div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {item.code}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={item.type === "RESTRICTED" ? "warning" : "secondary"}
                      className="text-[11px]"
                    >
                      {item.type === "RESTRICTED" ? "Restricted" : "General"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      NPR {item.budgetAmount.toLocaleString()}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-mono text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      +NPR {item.netIncome.toLocaleString()}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-mono text-xs font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                      -NPR {item.netExpense.toLocaleString()}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                      NPR {item.currentBalance.toLocaleString()}
                    </span>
                  </TableCell>
                </TableRow>
              ))
            )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Member Giving Statements Generator */}
      <Card className="border border-border bg-card">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-base font-semibold">
                Member Contribution Tax & Giving Statements
              </CardTitle>
              <CardDescription className="mt-1">
                Generate personalized contribution letters and official receipts for church members in one click.
              </CardDescription>
            </div>
            <Button className="gap-2 shrink-0">
              <Printer className="h-4 w-4" />
              <span>Batch Generate Giving Statements</span>
            </Button>
          </div>
        </CardHeader>
      </Card>
    </div>
  );
}
