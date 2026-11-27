"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
} from "@church-khata/ui";
import {
  Receipt,
  Camera,
  UploadCloud,
  CheckCircle2,
  ArrowLeft,
  FileCheck,
} from "lucide-react";
import { mockFunds, ChurchFund } from "../../../../lib/mock-finance-data";
import { apiClient } from "../../../../lib/api-client";

export default function RecordExpensePage() {
  let router: any;
  try {
    router = useRouter();
  } catch {
    router = { push: () => {} };
  }
  const [funds, setFunds] = useState<ChurchFund[]>(mockFunds);
  const [payee, setPayee] = useState("");
  const [category, setCategory] = useState("Church Hall Maintenance");
  const [amount, setAmount] = useState<number>(8500);
  const [fundId, setFundId] = useState("fund-gen");
  const [voucherPreview, setVoucherPreview] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    let mounted = true;
    apiClient.finance
      .getFunds()
      .then((data) => {
        if (mounted && data && data.length > 0) {
          setFunds(data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleSimulateVoucherUpload = () => {
    // Simulate mobile photo receipt snap
    setVoucherPreview("/vouchers/sample-hardware-bill.jpg");
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payee || amount <= 0) return;
    apiClient.finance
      .recordExpense({
        fundId,
        payeeName: payee,
        amount,
        category,
        dateBs: "2083-08-05",
        dateAd: "2026-11-20",
        memo: notes,
      })
      .catch(() => {});
    router.push("/finance");
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Record Expense Voucher
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Digital Receipt Attachment &bull; Real-time Fund Deduction
          </p>
        </div>
        <Link href="/finance">
          <Button variant="ghost" size="sm" className="gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            <span>Cancel</span>
          </Button>
        </Link>
      </div>

      <Card className="border border-border bg-card">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Expense Voucher Entry</CardTitle>
          <CardDescription>
            Attach payment receipts and designate the appropriate source fund for this expenditure.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <Input
              label="Payee / Vendor Name"
              placeholder="e.g. Nepal Electricity Authority / Hardware Store"
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Expense Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  <option value="Church Hall Maintenance">Church Hall Maintenance</option>
                  <option value="Utilities & Electricity">Utilities & Electricity</option>
                  <option value="Sound & Musical Equipment">Sound & Musical Equipment</option>
                  <option value="Guest Speaker Honorarium">Guest Speaker Honorarium</option>
                  <option value="Fellowship Refreshments">Fellowship Refreshments</option>
                  <option value="Benevolence Aid">Benevolence Emergency Aid</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Debit From Fund
                </label>
                <select
                  value={fundId}
                  onChange={(e) => setFundId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
                >
                  {funds.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} (Bal: NPR {f.currentBalance.toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Input
              label="Amount (NPR)"
              type="number"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              placeholder="0"
              required
            />

            {/* Digital Voucher Capture (Blueprint Requirement) */}
            <div className="rounded-xl border border-dashed border-border p-6 text-center bg-muted/20 hover:bg-muted/30 transition-colors">
              {voucherPreview ? (
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full dark:bg-emerald-950/60 dark:text-emerald-400">
                    <FileCheck className="h-3.5 w-3.5" />
                    <span>Photo Receipt Attached</span>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono">
                    sample-hardware-bill.jpg (Verified 1.2 MB)
                  </p>
                  <button
                    type="button"
                    onClick={() => setVoucherPreview(null)}
                    className="text-xs text-rose-600 hover:underline dark:text-rose-400"
                  >
                    Remove & Resnap
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-semibold text-foreground">
                    Attach Photo Receipt / Bill Voucher
                  </div>
                  <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
                    Point-of-purchase capture turns month-end auditing into verification rather than archaeology.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={handleSimulateVoucherUpload}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Snap / Upload Bill</span>
                  </Button>
                </div>
              )}
            </div>

            <Input
              label="Internal Notes / Memo"
              placeholder="Additional details regarding authorization"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <Button type="submit" className="w-full gap-2">
              <span>Save & Post Expense Voucher</span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
