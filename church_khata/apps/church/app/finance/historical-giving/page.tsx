"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from "@church-khata/ui";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Import,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  GIVING_TYPES,
  HistoricalGivingMember,
  HistoricalGivingPreview,
  apiClient,
  financeApi,
} from "../../../lib/api-client";

export interface DraftHistoryRow {
  id: string;
  /** Resolved member id; empty when the row only knows a name from a CSV. */
  memberId: string;
  memberName: string;
  givingType: string;
  entryMode: "DATED" | "SUMMARY";
  amount: number;
  contributedOn: string;
  periodLabel: string;
  note: string;
}

export const GIVING_CSV_TEMPLATE =
  "member,giving_type,entry_mode,amount,date,period,note\n" +
  "Ram Shrestha,TITHE,DATED,1500,2025-01-05,,\n" +
  "Sita Gurung,TITHE,SUMMARY,24000,,2080/81,Old book total";

export interface ParsedCsvRow {
  memberName: string;
  givingType: string;
  entryMode: "DATED" | "SUMMARY";
  amount: number;
  date: string;
  period: string;
  note: string;
}

export interface CsvParseResult {
  rows: ParsedCsvRow[];
  errors: string[];
}

/** Splits one CSV line, supporting quoted cells with commas and doubled quotes. */
export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (inQuotes) {
      if (character === '"') {
        if (line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += character;
      }
    } else if (character === '"') {
      inQuotes = true;
    } else if (character === ",") {
      cells.push(current);
      current = "";
    } else {
      current += character;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

/**
 * Parses `member,giving_type,entry_mode,amount,date,period,note` rows.
 * Empty entry_mode means "dated" when a date is present, otherwise "summary".
 */
export function parseHistoricalGivingCsv(text: string): CsvParseResult {
  const rows: ParsedCsvRow[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const cells = parseCsvLine(trimmed);
    const firstCell = (cells[0] || "").toLowerCase();
    if (index === 0 && ["member", "member name", "name"].includes(firstCell)) {
      return;
    }
    if (cells.length < 4) {
      errors.push(
        `Line ${index + 1}: needs member, type, amount and either a date or a period.`,
      );
      return;
    }

    const memberName = cells[0];
    if (!memberName) {
      errors.push(`Line ${index + 1}: member name is missing.`);
      return;
    }

    const amount = Number(cells[3]);
    if (!Number.isFinite(amount) || amount <= 0) {
      errors.push(`Line ${index + 1}: amount must be a number greater than 0.`);
      return;
    }

    const rawMode = (cells[2] || "").toLowerCase();
    const date = cells[4] || "";
    let entryMode: "DATED" | "SUMMARY";
    if (rawMode === "dated" || rawMode === "summary") {
      entryMode = rawMode === "dated" ? "DATED" : "SUMMARY";
    } else if (rawMode !== "") {
      errors.push(
        `Line ${index + 1}: mode must be DATED or SUMMARY (or left empty).`,
      );
      return;
    } else {
      entryMode = date ? "DATED" : "SUMMARY";
    }

    if (entryMode === "DATED" && !date) {
      errors.push(`Line ${index + 1}: a dated row needs its gift date.`);
      return;
    }

    rows.push({
      memberName,
      givingType: (cells[1] || "OTHER").toUpperCase(),
      entryMode,
      amount,
      date,
      period: cells[5] || "",
      note: cells[6] || "",
    });
  });

  return { rows, errors };
}

export interface HistoricalGivingFormProps {
  initialMembers?: HistoricalGivingMember[];
}

export function HistoricalGivingForm({
  initialMembers,
}: HistoricalGivingFormProps) {
  const [members, setMembers] = useState<HistoricalGivingMember[]>(
    initialMembers ?? [],
  );
  const [label, setLabel] = useState("Past paper books");
  const [asOfDate, setAsOfDate] = useState("2026-07-16");
  const [rows, setRows] = useState<DraftHistoryRow[]>([]);

  const [draftMemberId, setDraftMemberId] = useState("");
  const [draftType, setDraftType] = useState<string>("TITHE");
  const [draftMode, setDraftMode] = useState<"DATED" | "SUMMARY">("DATED");
  const [draftAmount, setDraftAmount] = useState<string>("");
  const [draftDate, setDraftDate] = useState("2025-01-05");
  const [draftPeriod, setDraftPeriod] = useState("");

  const [preview, setPreview] = useState<HistoricalGivingPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [imported, setImported] = useState<any>(null);

  useEffect(() => {
    if (initialMembers && initialMembers.length > 0) return;
    let cancelled = false;
    financeApi
      .getHistoricalGivingMembers()
      .then((rows) => {
        if (!cancelled) setMembers(rows);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialMembers]);

  const draftTotal = useMemo(
    () => rows.reduce((sum, row) => sum + row.amount, 0),
    [rows],
  );

  const addRow = () => {
    if (!draftMemberId) {
      setError("Choose a member for this row.");
      return;
    }
    const amount = Number(draftAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Amount must be greater than 0.");
      return;
    }
    if (draftMode === "DATED" && !draftDate) {
      setError("A dated contribution needs its date.");
      return;
    }
    setRows((current) => [
      ...current,
      {
        id: `row-${Date.now()}-${current.length}`,
        memberId: draftMemberId,
        memberName:
          members.find((member) => member.id === draftMemberId)?.fullName || "",
        givingType: draftType,
        entryMode: draftMode,
        amount,
        contributedOn: draftMode === "DATED" ? draftDate : asOfDate,
        periodLabel: draftPeriod,
        note: "",
      },
    ]);
    setDraftAmount("");
    setPreview(null);
    setError(null);
  };

  const removeRow = (id: string) => {
    setRows((current) => current.filter((row) => row.id !== id));
    setPreview(null);
  };

  const handlePreview = async () => {
    if (rows.length === 0) {
      setError("Add at least one history row first.");
      return;
    }
    setIsPreviewing(true);
    setError(null);
    try {
      const result = await apiClient.finance.previewHistoricalGiving({
        asOfDate,
        rows: rows.map((row) => ({
          memberId: row.memberId || undefined,
          memberName: row.memberId ? undefined : row.memberName || undefined,
          givingType: row.givingType,
          entryMode: row.entryMode,
          amount: row.amount,
          contributedOn: row.entryMode === "DATED" ? row.contributedOn : undefined,
          periodLabel: row.periodLabel || null,
          note: row.note || null,
        })),
      });
      setPreview(result);
    } catch (err: any) {
      setError(err?.message || "Could not check these rows.");
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleImport = async () => {
    if (!preview || preview.totals.valid === 0) return;
    setIsImporting(true);
    setError(null);
    try {
      const result = await apiClient.finance.importHistoricalGiving({
        label: label.trim() || "Past records",
        asOfDate,
        rows: rows.map((row) => ({
          memberId: row.memberId || undefined,
          memberName: row.memberId ? undefined : row.memberName || undefined,
          givingType: row.givingType,
          entryMode: row.entryMode,
          amount: row.amount,
          contributedOn: row.entryMode === "DATED" ? row.contributedOn : undefined,
          periodLabel: row.periodLabel || null,
          note: row.note || null,
        })),
      });
      setImported(result);
      setPreview(null);
    } catch (err: any) {
      setError(err?.message || "Nothing was imported.");
    } finally {
      setIsImporting(false);
    }
  };

  const memberName = (id: string) =>
    members.find((member) => member.id === id)?.fullName || id;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-[#4F46E5]" />
          Bring in old giving records
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Moving from paper books? Add each old tithe or offering with its date
          when you know it. If the old book only has a total for a member, record
          one clearly labelled total instead — it is stored separately and never
          shown as a dated gift.
        </p>
      </div>

      {imported && (
        <Card className="border-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/20">
          <CardContent className="p-4 space-y-1">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Imported {imported.rowCount ?? rows.length} historical records
            </p>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
              {imported.label} · up to {imported.asOfDate} ·{" "}
              {Number(imported.totalAmount ?? draftTotal).toLocaleString()}
            </p>
            <p className="text-[11px] text-emerald-800/70 dark:text-emerald-300/70">
              These are history only. This year&apos;s receipts and reports are
              unchanged.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Import details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold" htmlFor="hg-label">
              What are these records?
            </label>
            <Input
              id="hg-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Paper books 2078-2081"
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-xs font-semibold" htmlFor="hg-asof">
              Records are complete up to
            </label>
            <Input
              id="hg-asof"
              type="date"
              value={asOfDate}
              onChange={(event) => setAsOfDate(event.target.value)}
              className="mt-1"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Upload a CSV</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Columns: member, giving_type, entry_mode (DATED or SUMMARY, may be
            empty), amount, date, period, note. A row with no date becomes a
            summary total for that member.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="hg-csv"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-muted/50"
            >
              <Upload className="h-3.5 w-3.5" />
              Choose CSV file
            </label>
            <input
              id="hg-csv"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const parsed = parseHistoricalGivingCsv(await file.text());
                const mapped: DraftHistoryRow[] = parsed.rows.map(
                  (row, index) => {
                    const match = members.find(
                      (member) =>
                        member.fullName.trim().toLowerCase() ===
                        row.memberName.trim().toLowerCase(),
                    );
                    return {
                      id: `csv-${Date.now()}-${index}`,
                      memberId: match?.id || "",
                      memberName: row.memberName,
                      givingType: row.givingType,
                      entryMode: row.entryMode,
                      amount: row.amount,
                      contributedOn: row.date || asOfDate,
                      periodLabel: row.period,
                      note: row.note,
                    };
                  },
                );
                setRows((current) => [...current, ...mapped]);
                setCsvErrors(parsed.errors);
                setCsvFileName(file.name);
                setPreview(null);
                event.target.value = "";
              }}
            />
            <a
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(
                GIVING_CSV_TEMPLATE,
              )}`}
              download="giving-history-template.csv"
              className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-xs text-[#4F46E5] hover:underline"
            >
              <Download className="h-3.5 w-3.5" />
              Download CSV template
            </a>
            {csvFileName && (
              <span className="text-[11px] text-muted-foreground">
                Added rows from {csvFileName}
              </span>
            )}
          </div>
          {csvErrors.length > 0 && (
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300 space-y-1">
              {csvErrors.map((message) => (
                <p key={message}>{message}</p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Add a history row</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold" htmlFor="hg-member">
                Member
              </label>
              <select
                id="hg-member"
                value={draftMemberId}
                onChange={(event) => setDraftMemberId(event.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="">Choose a member…</option>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold" htmlFor="hg-type">
                Giving type
              </label>
              <select
                id="hg-type"
                value={draftType}
                onChange={(event) => setDraftType(event.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                {GIVING_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.charAt(0) + type.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold" htmlFor="hg-mode">
                How detailed is the old record?
              </label>
              <select
                id="hg-mode"
                value={draftMode}
                onChange={(event) =>
                  setDraftMode(event.target.value as "DATED" | "SUMMARY")
                }
                className="mt-1 h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="DATED">Exact gift with date</option>
                <option value="SUMMARY">Only a total</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold" htmlFor="hg-amount">
                Amount
              </label>
              <Input
                id="hg-amount"
                type="number"
                min={0}
                step="0.01"
                placeholder="0.00"
                value={draftAmount}
                onChange={(event) => setDraftAmount(event.target.value)}
                className="mt-1 font-mono"
              />
            </div>
            {draftMode === "DATED" ? (
              <div>
                <label className="text-xs font-semibold" htmlFor="hg-date">
                  Gift date
                </label>
                <Input
                  id="hg-date"
                  type="date"
                  value={draftDate}
                  onChange={(event) => setDraftDate(event.target.value)}
                  className="mt-1"
                />
              </div>
            ) : (
              <div>
                <label className="text-xs font-semibold" htmlFor="hg-period">
                  Period the total covers (optional)
                </label>
                <Input
                  id="hg-period"
                  value={draftPeriod}
                  onChange={(event) => setDraftPeriod(event.target.value)}
                  placeholder="2080/81"
                  className="mt-1"
                />
              </div>
            )}
          </div>
          <div className="flex justify-end">
            <Button type="button" onClick={addRow} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add row
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">
            Rows to import ({rows.length})
          </CardTitle>
          <span className="text-xs font-mono text-muted-foreground">
            Total {draftTotal.toLocaleString()}
          </span>
        </CardHeader>
        <CardContent className="space-y-2">
          {rows.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No rows yet. Add the old contributions you want in the system.
            </p>
          ) : (
            rows.map((row, index) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5 text-xs"
              >
                <span className="font-medium">
                  {row.memberName || memberName(row.memberId)}
                </span>
                <Badge variant="secondary" className="text-[10px]">
                  {row.givingType}
                </Badge>
                <Badge
                  variant="outline"
                  className="text-[10px] text-amber-700 border-amber-300"
                >
                  {row.entryMode === "DATED"
                    ? `Dated ${row.contributedOn}`
                    : `Total${row.periodLabel ? ` ${row.periodLabel}` : ""}`}
                </Badge>
                <span className="font-mono">{row.amount.toLocaleString()}</span>
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  aria-label={`Remove row ${index + 1}`}
                  className="text-muted-foreground hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handlePreview}
              disabled={isPreviewing || rows.length === 0}
            >
              {isPreviewing ? "Checking..." : "Check rows"}
            </Button>
            <Button
              type="button"
              onClick={handleImport}
              disabled={
                isImporting ||
                !preview ||
                preview.totals.valid === 0 ||
                preview.totals.errors > 0 ||
                preview.totals.duplicates > 0
              }
              className="gap-1.5"
            >
              <Import className="h-4 w-4" />
              {isImporting ? "Importing..." : "Import records"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Preview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="outline">{preview.totals.valid} ready</Badge>
              {preview.totals.errors > 0 && (
                <Badge variant="outline" className="text-rose-600 border-rose-300">
                  {preview.totals.errors} need fixing
                </Badge>
              )}
              {preview.totals.duplicates > 0 && (
                <Badge variant="outline" className="text-amber-700 border-amber-300">
                  {preview.totals.duplicates} duplicates
                </Badge>
              )}
              <span className="text-muted-foreground font-mono">
                {preview.totals.totalAmount.toLocaleString()}
              </span>
            </div>
            {preview.rows.map((row) => (
              <div
                key={row.index}
                className="rounded-lg border border-border p-2.5 text-xs flex flex-col gap-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {row.memberName || "Unknown member"} · {row.givingType} ·{" "}
                    {row.entryMode === "DATED" ? row.contributedOn : "total"}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-mono">{row.amount.toLocaleString()}</span>
                    <Badge
                      variant="outline"
                      className={
                        row.status === "VALID"
                          ? "text-emerald-700 border-emerald-300"
                          : row.status === "DUPLICATE"
                            ? "text-amber-700 border-amber-300"
                            : "text-rose-600 border-rose-300"
                      }
                    >
                      {row.status}
                    </Badge>
                  </span>
                </div>
                {row.errors.length > 0 && (
                  <p className="text-rose-600 dark:text-rose-400 flex items-start gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    {row.errors.join(" ")}
                  </p>
                )}
              </div>
            ))}
            {(preview.totals.errors > 0 || preview.totals.duplicates > 0) && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Nothing is imported while any row needs fixing or is a duplicate.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {error && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}

export default function HistoricalGivingPage() {
  return <HistoricalGivingForm />;
}
