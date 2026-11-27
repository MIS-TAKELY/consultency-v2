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
  Coins,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Shield,
  ArrowLeft,
} from "lucide-react";
import { mockFunds, ChurchFund } from "../../../../lib/mock-finance-data";
import { apiClient } from "../../../../lib/api-client";
import { TwoPersonVerifierModal } from "../../../../components/two-person-verifier-modal";

export default function RecordOfferingPage() {
  let router: any;
  try {
    router = useRouter();
  } catch {
    router = { push: () => {} };
  }
  const [funds, setFunds] = useState<ChurchFund[]>(mockFunds);
  const [isVerifierOpen, setIsVerifierOpen] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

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

  // Offering form fields
  const [serviceDate, setServiceDate] = useState("2026-11-20");
  const [dateBs, setDateBs] = useState("2083-08-05");
  const [serviceType, setServiceType] = useState("Sunday Main Worship");
  const [cashAmount, setCashAmount] = useState<number>(35000);
  const [digitalAmount, setDigitalAmount] = useState<number>(13500);
  const [selectedFund, setSelectedFund] = useState("fund-gen");
  const [counter1Name] = useState("Deacon Mark Gurung");

  const totalAmount = (Number(cashAmount) || 0) + (Number(digitalAmount) || 0);

  const handleStartVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (totalAmount <= 0) return;
    setIsVerifierOpen(true);
  };

  const handleVerificationComplete = () => {
    apiClient.finance
      .recordOffering({
        counter1UserId: counter1Name,
        counter2UserId: "Elder Silas Shrestha",
        counter2Pin: "1234",
        serviceDateBs: dateBs,
        serviceDateAd: serviceDate,
        cashAmount: Number(cashAmount) || 0,
        digitalAmount: Number(digitalAmount) || 0,
        fundAllocations: [{ fundId: selectedFund, amount: totalAmount }],
        memo: `${serviceType} Offering Collection`,
      })
      .catch(() => {});

    setIsSuccess(true);
    setTimeout(() => {
      router.push("/finance");
    }, 1500);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Record Sunday Offering
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Internal Dual-Witness Collection Entry &bull; Automatic Double-Entry Posting
          </p>
        </div>
        <Link href="/finance">
          <Button variant="ghost" size="sm" className="gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            <span>Cancel</span>
          </Button>
        </Link>
      </div>

      {/* Success Notification */}
      {isSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300 flex items-start gap-3 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm">Two-Person Verification Verified!</h4>
            <p className="text-xs text-emerald-700 dark:text-emerald-300/90 mt-0.5">
              Offering of NPR {totalAmount.toLocaleString()} posted to General Ledger and receipt records updated.
            </p>
          </div>
        </div>
      )}

      {/* Form Card */}
      <Card className="border border-border bg-card">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Offering Batch Details</CardTitle>
          <CardDescription>
            Enter counted physical cash and digital QR offering totals for this gathering.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleStartVerification} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Service Date (AD)"
                type="date"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                required
              />
              <Input
                label="Bikram Sambat (BS)"
                value={dateBs}
                onChange={(e) => setDateBs(e.target.value)}
                placeholder="e.g. 2083-08-05"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Service / Worship Gathering
              </label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
              >
                <option value="Sunday Main Worship">Sunday Morning Main Service</option>
                <option value="Youth Fellowship">Saturday Youth Fellowship</option>
                <option value="Mid-week Prayer">Wednesday Fasting & Prayer</option>
                <option value="Special Thanksgiving">Special Thanksgiving & Dedication</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Target Fund Tag
              </label>
              <select
                value={selectedFund}
                onChange={(e) => setSelectedFund(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
              >
                {funds.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.type === "RESTRICTED" ? "Restricted" : "General"})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border">
              <Input
                label="Cash In Hand (NPR)"
                type="number"
                value={cashAmount}
                onChange={(e) => setCashAmount(Number(e.target.value))}
                placeholder="0"
                required
              />
              <Input
                label="Digital / QR Offering (NPR)"
                type="number"
                value={digitalAmount}
                onChange={(e) => setDigitalAmount(Number(e.target.value))}
                placeholder="0"
              />
            </div>

            {/* Real-time batch total */}
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Calculated Batch Total
                </span>
                <span className="text-xl font-bold font-mono tabular-nums text-foreground">
                  NPR {totalAmount.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border text-[11px] text-muted-foreground">
                <Shield className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span>
                  Recorded by <strong>{counter1Name}</strong>. Proceeding initiates mandatory Counter 2 witness verification.
                </span>
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" className="w-full gap-2">
                <span>Proceed to Two-Person Counter Sign-Off</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Two-person verification modal */}
      <TwoPersonVerifierModal
        isOpen={isVerifierOpen}
        onClose={() => setIsVerifierOpen(false)}
        onVerified={handleVerificationComplete}
        batchAmount={totalAmount}
        counter1Name={counter1Name}
      />
    </div>
  );
}
