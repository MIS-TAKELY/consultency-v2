"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Badge, Button } from "@church-khata/ui";
import { Check, Eye, EyeOff, Lock, Save, Share2 } from "lucide-react";
import {
  BranchReportGrant,
  BranchReportRecipientScope,
  ChurchBranchItem,
  reportSharingApi,
} from "../lib/api-client";

export interface ReportSharingPanelProps {
  branchId: string;
  branchName: string;
  hierarchyBranches: ChurchBranchItem[];
  canEdit: boolean;
}

interface ReportField {
  key: string;
  label: string;
  group: "Finance" | "Members";
  hint: string;
}

/**
 * Only aggregate summaries are shareable. Raw vouchers, receipts and member
 * profiles are never part of a shared report.
 */
export const REPORT_FIELDS: ReportField[] = [
  {
    key: "finance.receipts",
    label: "Cash receipts total",
    group: "Finance",
    hint: "Sum of posted receipts for the period.",
  },
  {
    key: "finance.payments",
    label: "Cash payments total",
    group: "Finance",
    hint: "Sum of posted payments for the period.",
  },
  {
    key: "finance.netBalance",
    label: "Net cash balance",
    group: "Finance",
    hint: "Receipts minus payments. No individual entries.",
  },
  {
    key: "members.count",
    label: "Member count",
    group: "Members",
    hint: "Number of member records in this church unit.",
  },
  {
    key: "members.activeCount",
    label: "Active member count",
    group: "Members",
    hint: "Members currently marked active.",
  },
];

const DEFAULT_GRANT = (branchId: string): BranchReportGrant => ({
  sourceBranchId: branchId,
  enabled: false,
  recipientScope: "HEAD",
  recipientBranchIds: [],
  allowedFieldKeys: [],
});

const SCOPE_OPTIONS: Array<{
  value: BranchReportRecipientScope;
  label: string;
  hint: string;
}> = [
  {
    value: "HEAD",
    label: "Head church only",
    hint: "Only the main church unit of this chain receives the report.",
  },
  {
    value: "ALL",
    label: "All units in the chain",
    hint: "Every other church unit in this organization can read the summary.",
  },
  {
    value: "SELECTED",
    label: "Selected units",
    hint: "Choose exactly which church units receive the report.",
  },
];

export function validateGrantDraft(grant: BranchReportGrant): string | null {
  if (!grant.enabled) return null;
  if (grant.allowedFieldKeys.length === 0) {
    return "Select at least one report field before enabling sharing.";
  }
  if (
    grant.recipientScope === "SELECTED" &&
    grant.recipientBranchIds.length === 0
  ) {
    return "Select at least one church unit to receive this report.";
  }
  return null;
}

export function ReportSharingPanel({
  branchId,
  branchName,
  hierarchyBranches,
  canEdit,
}: ReportSharingPanelProps) {
  const [grant, setGrant] = useState<BranchReportGrant>(() =>
    DEFAULT_GRANT(branchId),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!branchId) return;
    let cancelled = false;
    setIsLoading(true);
    reportSharingApi
      .getGrant(branchId)
      .then((loaded) => {
        if (!cancelled) setGrant(loaded);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || "Could not load sharing settings.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [branchId]);

  const recipientCandidates = useMemo(
    () =>
      (hierarchyBranches || []).filter(
        (branch) => branch.id !== branchId && branch.isActive !== false,
      ),
    [hierarchyBranches, branchId],
  );

  const recipients = useMemo(() => {
    if (grant.recipientScope === "HEAD") {
      const head = recipientCandidates.find((branch) => branch.isMainBranch);
      return head ? [head] : [];
    }
    if (grant.recipientScope === "ALL") return recipientCandidates;
    return recipientCandidates.filter((branch) =>
      grant.recipientBranchIds.includes(branch.id),
    );
  }, [grant.recipientScope, grant.recipientBranchIds, recipientCandidates]);

  const selectedFieldLabels = useMemo(
    () =>
      REPORT_FIELDS.filter((field) =>
        grant.allowedFieldKeys.includes(field.key),
      ),
    [grant.allowedFieldKeys],
  );

  const update = useCallback((changes: Partial<BranchReportGrant>) => {
    setNotice(null);
    setError(null);
    setGrant((current) => ({ ...current, ...changes }));
  }, []);

  const toggleField = (key: string, checked: boolean) => {
    const next = checked
      ? [...grant.allowedFieldKeys, key]
      : grant.allowedFieldKeys.filter((existing) => existing !== key);
    update({ allowedFieldKeys: next });
  };

  const toggleRecipient = (id: string, checked: boolean) => {
    const next = checked
      ? [...grant.recipientBranchIds, id]
      : grant.recipientBranchIds.filter((existing) => existing !== id);
    update({ recipientBranchIds: next });
  };

  const handleSave = async () => {
    const validation = validateGrantDraft(grant);
    if (validation) {
      setError(validation);
      return;
    }
    setIsSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await reportSharingApi.saveGrant(branchId, {
        enabled: grant.enabled,
        recipientScope: grant.recipientScope,
        recipientBranchIds:
          grant.recipientScope === "SELECTED"
            ? grant.recipientBranchIds
            : [],
        allowedFieldKeys: grant.allowedFieldKeys,
      });
      setGrant(saved);
      setNotice(
        saved.enabled
          ? "Sharing saved. Only the selected fields are visible to the selected church units."
          : "Sharing turned off. No report from this church unit is visible to anyone.",
      );
    } catch (err: any) {
      setError(err?.message || "Could not save sharing settings.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      aria-label="Report sharing"
      data-testid="report-sharing-panel"
      className="p-4 space-y-4 bg-indigo-50/30 dark:bg-indigo-950/10"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-950/40 text-[#4F46E5] dark:text-[#818CF8] shrink-0 mt-0.5">
            <Share2 className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-sm text-foreground">
                Report Sharing with the Church Chain
              </span>
              <Badge
                variant="outline"
                className={
                  grant.enabled
                    ? "text-emerald-700 border-emerald-300"
                    : "text-zinc-600 border-zinc-300"
                }
              >
                {grant.enabled ? "Shared (selected fields)" : "Off (default)"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Send an aggregate summary from {branchName} to chosen church units.
              Recipients see only the fields you tick — never transactions,
              member profiles or editing rights.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant={grant.enabled ? "outline" : "default"}
          disabled={!canEdit}
          onClick={() => update({ enabled: !grant.enabled })}
          className="h-8 gap-1.5 text-xs shrink-0"
        >
          {grant.enabled ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              <span>Turn sharing off</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              <span>Share a report</span>
            </>
          )}
        </Button>
      </div>

      {!canEdit && (
        <div
          role="note"
          className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-md px-3 py-2"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>
            Read-only. Only leadership of this church unit can change what it
            shares.
          </span>
        </div>
      )}

      <fieldset className="space-y-2" disabled={!canEdit || !grant.enabled}>
        <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Who receives the report
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {SCOPE_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={`flex flex-col gap-0.5 rounded-lg border p-3 text-xs cursor-pointer ${
                grant.recipientScope === option.value
                  ? "border-[#4F46E5] bg-white dark:bg-zinc-900"
                  : "border-border bg-white/60 dark:bg-zinc-900/40"
              } ${!canEdit || !grant.enabled ? "opacity-60 cursor-not-allowed" : ""}`}
            >
              <span className="flex items-center gap-2 font-semibold text-foreground">
                <input
                  type="radio"
                  name="report-recipient-scope"
                  value={option.value}
                  checked={grant.recipientScope === option.value}
                  onChange={() => update({ recipientScope: option.value })}
                  disabled={!canEdit || !grant.enabled}
                />
                {option.label}
              </span>
              <span className="text-muted-foreground pl-5">{option.hint}</span>
            </label>
          ))}
        </div>

        {grant.recipientScope === "SELECTED" && (
          <div className="rounded-lg border border-border bg-white dark:bg-zinc-900 p-3 space-y-1.5">
            <span className="text-xs font-semibold text-foreground">
              Selected church units under the head church
            </span>
            {recipientCandidates.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                This church has no other units in its chain yet.
              </p>
            ) : (
              recipientCandidates.map((branch) => (
                <label
                  key={branch.id}
                  className="flex items-start gap-2 text-xs text-foreground"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={grant.recipientBranchIds.includes(branch.id)}
                    onChange={(event) =>
                      toggleRecipient(branch.id, event.target.checked)
                    }
                    disabled={!canEdit || !grant.enabled}
                  />
                  <span>
                    {branch.name}
                    {branch.isMainBranch ? " (Head church)" : ""}
                    {branch.parentBranchName ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · under {branch.parentBranchName}
                      </span>
                    ) : null}
                  </span>
                </label>
              ))
            )}
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-2" disabled={!canEdit || !grant.enabled}>
        <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          What the report may contain
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {REPORT_FIELDS.map((field) => (
            <label
              key={field.key}
              className="flex items-start gap-2 rounded-lg border border-border bg-white dark:bg-zinc-900 p-2.5 text-xs"
            >
              <input
                type="checkbox"
                className="mt-0.5"
                checked={grant.allowedFieldKeys.includes(field.key)}
                onChange={(event) =>
                  toggleField(field.key, event.target.checked)
                }
                disabled={!canEdit || !grant.enabled}
              />
              <span>
                <span className="font-medium text-foreground">
                  {field.label}
                </span>
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground ml-1">
                  {field.group}
                </span>
                <span className="block text-muted-foreground">
                  {field.hint}
                </span>
              </span>
            </label>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground">
          Member-level details and raw transactions are never included in a
          shared report.
        </p>
      </fieldset>

      <div
        data-testid="report-sharing-preview"
        className="rounded-lg border border-border bg-white dark:bg-zinc-900 p-3 space-y-1"
      >
        <span className="text-xs font-semibold text-foreground">
          Preview: what recipients will see
        </span>
        {!grant.enabled ? (
          <p className="text-xs text-muted-foreground">
            Sharing is off. Nothing from {branchName} is visible to other church
            units.
          </p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              To:{" "}
              {recipients.length > 0
                ? recipients.map((branch) => branch.name).join(", ")
                : "No recipient selected yet"}
            </p>
            <ul className="flex flex-wrap gap-1.5 pt-1">
              {selectedFieldLabels.length > 0 ? (
                selectedFieldLabels.map((field) => (
                  <li key={field.key}>
                    <Badge variant="secondary" className="text-[10px]">
                      {field.label}
                    </Badge>
                  </li>
                ))
              ) : (
                <li className="text-xs text-muted-foreground">
                  No fields selected yet.
                </li>
              )}
            </ul>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5"
        >
          <Check className="h-3.5 w-3.5" />
          {notice}
        </p>
      )}

      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          disabled={!canEdit || isSaving || isLoading}
          onClick={handleSave}
          className="h-8 gap-1.5 text-xs"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{isSaving ? "Saving..." : "Save sharing settings"}</span>
        </Button>
      </div>
    </section>
  );
}

export default ReportSharingPanel;
