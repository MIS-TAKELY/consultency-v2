"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, cn } from "@church-khata/ui";
import { AlertTriangle, CheckCircle2, Landmark, Lock, Save } from "lucide-react";
import {
  DEFAULT_CHART_OF_ACCOUNTS,
  OpeningBalanceSetup,
  apiClient,
  financeApi,
  isMockOrTest,
} from "../../../lib/api-client";

export interface OpeningLine {
  amount: number;
  balanceType: "DEBIT" | "CREDIT";
}

export function summarizeOpeningLines(lines: OpeningLine[]) {
  const debit = Number(
    lines
      .filter((line) => line.balanceType === "DEBIT")
      .reduce((sum, line) => sum + (Number.isFinite(line.amount) ? line.amount : 0), 0)
      .toFixed(4),
  );
  const credit = Number(
    lines
      .filter((line) => line.balanceType === "CREDIT")
      .reduce((sum, line) => sum + (Number.isFinite(line.amount) ? line.amount : 0), 0)
      .toFixed(4),
  );
  return {
    debit,
    credit,
    hasValue: debit + credit > 0,
    balanced: Math.abs(debit - credit) < 0.0001,
  };
}

export interface OpeningBalancesWizardProps {
  initialLedgers?: Array<{
    id: string;
    name: string;
    code: string;
    balanceType: "DEBIT" | "CREDIT";
  }>;
  initialSetup?: OpeningBalanceSetup | null;
  initialStep?: 1 | 2 | 3;
}

export function OpeningBalancesWizard({
  initialLedgers,
  initialSetup = null,
  initialStep = 1,
}: OpeningBalancesWizardProps) {
  const [ledgers, setLedgers] = useState(initialLedgers ?? []);
  const [setup, setSetup] = useState<OpeningBalanceSetup | null>(initialSetup);
  const [step, setStep] = useState<1 | 2 | 3>(initialStep);

  const [fiscalYearLabel, setFiscalYearLabel] = useState("2082/83");
  const [startDate, setStartDate] = useState("2026-07-17");
  const [endDate, setEndDate] = useState("2027-07-16");
  const [currency, setCurrency] = useState("NPR");

  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [types, setTypes] = useState<Record<string, "DEBIT" | "CREDIT">>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState<OpeningBalanceSetup | null>(null);

  useEffect(() => {
    if (initialLedgers && initialLedgers.length > 0) return;
    let cancelled = false;
    financeApi
      .getLedgers()
      .then((rows) => {
        if (!cancelled && rows.length > 0) setLedgers(rows);
        else if (!cancelled && isMockOrTest()) setLedgers(DEFAULT_CHART_OF_ACCOUNTS);
      })
      .catch(() => {
        if (!cancelled && isMockOrTest()) setLedgers(DEFAULT_CHART_OF_ACCOUNTS);
      });
    return () => {
      cancelled = true;
    };
  }, [initialLedgers]);

  useEffect(() => {
    if (initialSetup) return;
    let cancelled = false;
    financeApi
      .getOpeningBalances()
      .then((current) => {
        if (!cancelled && current?.configured) setSetup(current);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialSetup]);

  const lines = useMemo(
    () =>
      ledgers.map((ledger) => ({
        ledger,
        amount: Number(amounts[ledger.id] || 0),
        balanceType: types[ledger.id] ?? ledger.balanceType,
        note: notes[ledger.id] || "",
      })),
    [ledgers, amounts, types, notes],
  );

  const totals = summarizeOpeningLines(lines);

  const validateStepOne = () => {
    if (!/^\d{4}\/\d{2,4}$/.test(fiscalYearLabel.trim())) {
      setError("Fiscal year must look like 2082/83 or 2026/27.");
      return false;
    }
    if (!startDate || !endDate) {
      setError("Choose the fiscal year start and end dates.");
      return false;
    }
    if (endDate <= startDate) {
      setError("Fiscal year end must be after the start date.");
      return false;
    }
    if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
      setError("Currency must be a three-letter code such as NPR.");
      return false;
    }
    setError(null);
    return true;
  };

  const validateStepTwo = () => {
    if (!totals.hasValue) {
      setError("Enter at least one opening balance.");
      return false;
    }
    if (!totals.balanced) {
      setError(
        `Debit and credit totals must match. Debit ${totals.debit.toLocaleString()}, credit ${totals.credit.toLocaleString()}.`,
      );
      return false;
    }
    setError(null);
    return true;
  };

  const handleSave = async () => {
    if (!validateStepTwo()) return;
    setIsSaving(true);
    try {
      const result = await apiClient.finance.setupOpeningBalances({
        fiscalYearLabel: fiscalYearLabel.trim(),
        startDate,
        endDate,
        currency: currency.trim().toUpperCase(),
        lines: lines
          .filter((line) => line.amount > 0)
          .map((line) => ({
            ledgerId: line.ledger.id,
            amount: line.amount,
            balanceType: line.balanceType,
            note: line.note || null,
          })),
      });
      setSaved(result);
      setError(null);
    } catch (err: any) {
      setError(err?.message || "Could not save opening balances.");
    } finally {
      setIsSaving(false);
    }
  };

  const configured = setup?.configured ? setup : null;
  const result = saved ?? configured;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Landmark className="h-6 w-6 text-[#4F46E5]" />
          Set up opening balances
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Starting partway through the year? Enter what the church already had on
          the first day you begin using this system. These are brought-forward
          values, not offerings or expenses, and they stay separate from
          activity you record afterwards.
        </p>
      </div>

      {result?.configured && (
        <Card className="border-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/20">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Opening balances are set for {result.fiscalYearLabel}
            </div>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
              {result.startDate} to {result.endDate} · {result.currency} · Debit{" "}
              {result.totalDebit.toLocaleString()} / Credit{" "}
              {result.totalCredit.toLocaleString()}
            </p>
            <p className="text-[11px] text-emerald-800/70 dark:text-emerald-300/70">
              A new fiscal year needs its own setup. Existing brought-forward
              values are never overwritten.
            </p>
          </CardContent>
        </Card>
      )}

      {!result?.configured && (
        <>
          <div className="flex items-center gap-2 text-xs font-semibold">
            {[1, 2, 3].map((index) => (
              <div
                key={index}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1",
                  step === index
                    ? "border-[#4F46E5] text-[#4F46E5]"
                    : "border-border text-muted-foreground",
                )}
              >
                <span>{index}</span>
                <span>
                  {index === 1
                    ? "Fiscal year"
                    : index === 2
                      ? "Balances"
                      : "Review"}
                </span>
              </div>
            ))}
          </div>

          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Fiscal year</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold" htmlFor="fy-label">
                      Fiscal year
                    </label>
                    <Input
                      id="fy-label"
                      value={fiscalYearLabel}
                      onChange={(event) => setFiscalYearLabel(event.target.value)}
                      placeholder="2082/83"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold" htmlFor="fy-currency">
                      Currency
                    </label>
                    <Input
                      id="fy-currency"
                      value={currency}
                      onChange={(event) => setCurrency(event.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold" htmlFor="fy-start">
                      Year starts
                    </label>
                    <Input
                      id="fy-start"
                      type="date"
                      value={startDate}
                      onChange={(event) => setStartDate(event.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold" htmlFor="fy-end">
                      Year ends
                    </label>
                    <Input
                      id="fy-end"
                      type="date"
                      value={endDate}
                      onChange={(event) => setEndDate(event.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    onClick={() => {
                      if (validateStepOne()) setStep(2);
                    }}
                  >
                    Continue to balances
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  What did the church already have on {startDate}?
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {ledgers.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No accounts found yet. Set up your chart of accounts first.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {lines.map((line) => (
                      <div
                        key={line.ledger.id}
                        className="grid gap-2 sm:grid-cols-[1fr_120px_110px_120px] items-center rounded-lg border border-border p-2.5"
                      >
                        <div className="text-xs">
                          <span className="font-medium text-foreground">
                            {line.ledger.name}
                          </span>
                          <span className="text-muted-foreground">
                            {" "}
                            · {line.ledger.code}
                          </span>
                        </div>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="0.00"
                          aria-label={`Opening balance for ${line.ledger.name}`}
                          value={amounts[line.ledger.id] ?? ""}
                          onChange={(event) =>
                            setAmounts((current) => ({
                              ...current,
                              [line.ledger.id]: event.target.value,
                            }))
                          }
                          className="h-8 font-mono text-xs"
                        />
                        <select
                          aria-label={`Balance type for ${line.ledger.name}`}
                          value={line.balanceType}
                          onChange={(event) =>
                            setTypes((current) => ({
                              ...current,
                              [line.ledger.id]: event.target.value as
                                | "DEBIT"
                                | "CREDIT",
                            }))
                          }
                          className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                        >
                          <option value="DEBIT">Debit</option>
                          <option value="CREDIT">Credit</option>
                        </select>
                        <Input
                          placeholder="Note (optional)"
                          aria-label={`Note for ${line.ledger.name}`}
                          value={notes[line.ledger.id] ?? ""}
                          onChange={(event) =>
                            setNotes((current) => ({
                              ...current,
                              [line.ledger.id]: event.target.value,
                            }))
                          }
                          className="h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3 text-xs">
                  <span>
                    Debit total:{" "}
                    <strong className="font-mono">
                      {totals.debit.toLocaleString()}
                    </strong>
                  </span>
                  <span>
                    Credit total:{" "}
                    <strong className="font-mono">
                      {totals.credit.toLocaleString()}
                    </strong>
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      totals.balanced && totals.hasValue
                        ? "text-emerald-700 border-emerald-300"
                        : "text-amber-700 border-amber-300",
                    )}
                  >
                    {totals.balanced && totals.hasValue
                      ? "Balanced"
                      : "Not balanced yet"}
                  </Badge>
                </div>
                {!totals.balanced && totals.hasValue && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Every opening balance needs its counterpart, for example an
                    opening fund balance. Debit and credit totals must match.
                  </p>
                )}

                <div className="flex justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(1)}
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      if (validateStepTwo()) setStep(3);
                    }}
                  >
                    Review
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Review before saving</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    These values are recorded as brought-forward opening balances
                    as of {startDate}. They are not offerings or expenses and will
                    not change this year&apos;s receipts or payments.
                  </span>
                </div>
                <div className="rounded-lg border border-border divide-y divide-border/60">
                  {lines
                    .filter((line) => line.amount > 0)
                    .map((line) => (
                      <div
                        key={line.ledger.id}
                        className="flex items-center justify-between p-2.5 text-xs"
                      >
                        <span>
                          {line.ledger.code} · {line.ledger.name}
                        </span>
                        <span className="font-mono">
                          {line.balanceType === "DEBIT" ? "Dr" : "Cr"}{" "}
                          {line.amount.toLocaleString()}
                        </span>
                      </div>
                    ))}
                </div>
                <div className="flex justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(2)}
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="gap-1.5"
                  >
                    {isSaving ? (
                      "Saving..."
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Confirm &amp; save
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
        <Lock className="h-3 w-3" />
        Opening balances are stored with their fiscal year and posting date so an
        auditor can see how the church started on this system.
      </p>
    </div>
  );
}

export default function OpeningBalancesPage() {
  return <OpeningBalancesWizard />;
}
