"use client";

import React, { useState, useEffect } from "react";
import { Card, Button, Badge, Skeleton } from "@church-khata/ui";
import { mockGivingHistory, MemberGivingItem } from "../../lib/mock-member-portal-data";
import { memberApiClient, isMockOrTest, shouldStartInLoadingState } from "../../lib/api-client";
import { QrOfferingSheet } from "../../components/qr-offering-sheet";
import { Plus, Download, ShieldCheck } from "lucide-react";

export default function MyGivingPage() {
  const isMock = isMockOrTest();
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [receipts, setReceipts] = useState<MemberGivingItem[]>(() => (isMock ? mockGivingHistory : []));
  const [ytdAmount, setYtdAmount] = useState(() =>
    isMock ? mockGivingHistory.reduce((sum, g) => sum + g.amount, 0) : 0
  );

  useEffect(() => {
    let mounted = true;
    memberApiClient.giving
      .getGivingSummary()
      .then((data) => {
        if (mounted && data) {
          if (Array.isArray(data.receipts)) setReceipts(data.receipts);
          if (typeof data.ytdGiving === "number") setYtdAmount(data.ytdGiving);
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

  const totalYtd = ytdAmount;

  const handleOfferingSuccess = (amount: number, fundName: string) => {
    setYtdAmount((prev) => prev + amount);
    setReceipts((prev) => [
      {
        id: `g-${Date.now()}`,
        receiptNumber: `REC-2083-${Math.floor(100 + Math.random() * 900)}`,
        dateBs: "2083-08-05",
        fundName,
        amount,
        paymentMethod: "FONEPAY_QR",
      },
      ...prev,
    ]);
  };

  const handleExportCsv = () => {
    if (typeof window === "undefined") return;
    const csvRows = [
      ["Receipt Number", "Date (BS)", "Fund Name", "Amount (NPR)", "Payment Method"],
      ...receipts.map((r) => [
        r.receiptNumber,
        r.dateBs,
        `"${r.fundName.replace(/"/g, '""')}"`,
        r.amount,
        r.paymentMethod,
      ]),
    ];
    const csvContent =
      "data:text/csv;charset=utf-8," + csvRows.map((e) => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `giving-receipts-2083-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            My Giving &amp; Tithes
          </h1>
          <p className="text-xs text-muted-foreground">
            Stewardship Ledger &amp; Verified Tax Receipts
          </p>
        </div>
        <Button
          size="sm"
          variant="primary"
          onClick={() => setIsQrOpen(true)}
          className="text-xs font-semibold"
        >
          <Plus className="h-4 w-4 mr-1" />
          Give Now
        </Button>
      </div>

      {/* YTD Giving Card - Pure White Serene KPI Card */}
      <Card className="p-5 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Year-To-Date (2083/84) Giving
          </span>
          <Badge
            variant="outline"
            className="text-[10px] gap-1 font-medium bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300"
          >
            <ShieldCheck className="h-3 w-3" />
            Audited Receipts
          </Badge>
        </div>
        <div className="mt-3 text-3xl font-bold font-mono text-foreground tracking-tight tabular-nums">
          NPR {totalYtd.toLocaleString()}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
          100% envelope-free digital receipts verified by branch treasurer.
        </p>
      </Card>

      {/* Giving Transactions List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Recent Giving Receipts
          </h3>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleExportCsv}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            <Download className="h-3.5 w-3.5 mr-1" />
            Export All (CSV)
          </Button>
        </div>

        <div className="space-y-2.5">
          {isLoading ? (
            [1, 2, 3, 4].map((i) => (
              <Card
                key={i}
                className="p-3.5 flex items-center justify-between border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]"
              >
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <div className="space-y-1.5 text-right">
                  <Skeleton className="h-4 w-20 ml-auto" />
                  <Skeleton className="h-3 w-16 ml-auto" />
                </div>
              </Card>
            ))
          ) : receipts.length === 0 ? (
            <Card className="p-8 text-center border-dashed border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
              <p className="text-xs text-muted-foreground">No giving records or offering receipts recorded yet.</p>
            </Card>
          ) : (
            receipts.map((item) => (
              <Card
                key={item.id}
                className="p-3.5 flex items-center justify-between border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]"
              >
                <div>
                  <span className="font-semibold text-xs text-foreground block">
                    {item.fundName}
                  </span>
                  <span className="text-[11px] text-muted-foreground font-mono">
                    {item.dateBs} BS &bull; Ref: {item.receiptNumber}
                  </span>
                </div>

                <div className="text-right">
                  <span className="font-mono font-bold text-sm text-foreground tabular-nums block">
                    NPR {item.amount.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {item.paymentMethod.replace("_", " ")}
                  </span>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      <QrOfferingSheet
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        onSuccess={handleOfferingSuccess}
      />
    </div>
  );
}
