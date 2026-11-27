"use client";

import { Input } from "@church-khata/ui";
import { DENOMINATION_OPTIONS, OTHER_DENOMINATION } from "../lib/denominations";

export interface DenominationFieldProps {
  choice: string;
  customValue: string;
  onChoiceChange: (choice: string) => void;
  onCustomValueChange: (value: string) => void;
  disabled?: boolean;
}

export function DenominationField({
  choice,
  customValue,
  onChoiceChange,
  onCustomValueChange,
  disabled,
}: DenominationFieldProps) {
  return (
    <div>
      <label
        htmlFor="tenant-denomination"
        className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5"
      >
        Denomination / Affiliation
      </label>
      <select
        id="tenant-denomination"
        className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:bg-[#12131A] dark:border-[#1E202E] dark:text-slate-100"
        value={choice}
        onChange={(e) => onChoiceChange(e.target.value)}
        disabled={disabled}
      >
        <option value="">Select a denomination…</option>
        {DENOMINATION_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
        <option value={OTHER_DENOMINATION}>Other (write your own)</option>
      </select>

      {choice === OTHER_DENOMINATION && (
        <div className="mt-2">
          <Input
            label="Custom denomination / affiliation"
            placeholder="e.g. Calvary Fellowship Network"
            value={customValue}
            onChange={(e) => onCustomValueChange(e.target.value)}
            disabled={disabled}
            required
          />
        </div>
      )}
    </div>
  );
}
