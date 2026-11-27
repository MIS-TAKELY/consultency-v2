"use client";

import React, { useState } from "react";
import { Modal, Button, Input } from "@church-khata/ui";
import { ShieldCheck, User, Shield } from "lucide-react";
import { verifyOfferingCounters } from "../lib/mock-finance-data";
import { apiClient } from "../lib/api-client";

export interface TwoPersonVerifierModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: () => void;
  batchAmount: number;
  counter1Name: string;
}

export const TwoPersonVerifierModal: React.FC<TwoPersonVerifierModalProps> = ({
  isOpen,
  onClose,
  onVerified,
  batchAmount,
  counter1Name,
}) => {
  const [counter2Name, setCounter2Name] = useState("Elder Silas Shrestha");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Call the finance engine validation rule
    const result = apiClient.finance.verifyOfferingCounters(counter1Name, counter2Name, pin);
    if (result.verified) {
      onVerified();
      onClose();
    } else {
      setError(result.message);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Dual-Authentication: Two-Person Offering Sign-Off"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel Batch
          </Button>
          <Button variant="default" onClick={handleVerify} className="gap-1.5">
            <ShieldCheck className="h-4 w-4" />
            <span>Confirm & Post Offering</span>
          </Button>
        </>
      }
    >
      <form onSubmit={handleVerify} className="space-y-4">
        {/* Accounting Control Notice */}
        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex items-start gap-3">
            <Shield className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground leading-relaxed">
                <strong className="text-foreground font-semibold">Internal Accounting Control:</strong> In accordance with church policy and audit guidelines, Sunday offering batches require two independent witnesses. Counter 2 must authenticate with their PIN to post the collection to the ledger.
              </p>
              <div className="pt-2 flex items-baseline justify-between border-t border-border mt-2">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Batch Total</span>
                <span className="font-mono text-base font-bold tabular-nums text-foreground">
                  NPR {batchAmount.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Counter 1 */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            First Counter (Recorded By)
          </label>
          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs text-foreground">
            <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="font-medium">{counter1Name}</span>
            <span className="text-muted-foreground">(Recorded cash/digital breakdown)</span>
          </div>
        </div>

        {/* Counter 2 Select */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Second Counter (Verifier)
          </label>
          <select
            value={counter2Name}
            onChange={(e) => setCounter2Name(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:border-zinc-800"
          >
            <option value="Elder Silas Shrestha">Elder Silas Shrestha (Authorized Verifier)</option>
            <option value="Pastor Samuel Thapa">Pastor Samuel Thapa (Senior Pastor)</option>
            <option value="Deaconess Ruth Pradhan">Deaconess Ruth Pradhan (Treasurer Alternate)</option>
          </select>
        </div>

        {/* PIN Input */}
        <div>
          <Input
            label="Counter 2 Secret 4-Digit PIN"
            type="password"
            maxLength={4}
            placeholder="Enter 4-digit PIN (demo: 1234)"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            error={error || undefined}
            helperText="PIN authenticates physical witness presence and is never stored in plain text."
            required
          />
        </div>
      </form>
    </Modal>
  );
};
