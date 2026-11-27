"use client";

import React, { useState } from "react";
import { Modal, Button, Input } from "@church-khata/ui";
import { initiateDigitalOffering } from "../lib/mock-member-portal-data";
import { memberApiClient } from "../lib/api-client";
import { QrCode, CheckCircle2 } from "lucide-react";

export interface QrOfferingSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (amount: number, fundName: string) => void;
}

export const QrOfferingSheet: React.FC<QrOfferingSheetProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [amount, setAmount] = useState(1000);
  const [fund, setFund] = useState("General Operating Fund");
  const [method, setMethod] = useState<"FONEPAY_QR" | "ESEWA" | "KHALTI">("FONEPAY_QR");
  const [isGenerated, setIsGenerated] = useState(false);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    initiateDigitalOffering(amount, fund, method);
    memberApiClient.giving.initiateDigitalOffering(amount, fund, method).catch(() => {});
    setIsGenerated(true);
  };

  const handleDone = () => {
    onSuccess?.(amount, fund);
    handleClose();
  };

  const handleClose = () => {
    setIsGenerated(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Digital Offering & Tithes"
      footer={
        isGenerated ? (
          <Button variant="primary" onClick={handleDone} className="w-full text-xs font-semibold">
            <CheckCircle2 className="h-4 w-4 mr-1.5" />
            Done & Save Receipt
          </Button>
        ) : (
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" onClick={handleClose} className="text-xs">
              Cancel
            </Button>
            <Button variant="primary" onClick={handleGenerate} className="text-xs font-semibold">
              <QrCode className="h-4 w-4 mr-1.5" />
              Generate Payment QR
            </Button>
          </div>
        )
      }
    >
      {isGenerated ? (
        <div className="text-center space-y-4 py-2">
          <div className="mx-auto w-48 h-48 border border-border rounded-2xl flex flex-col items-center justify-center p-4 bg-white text-zinc-900 shadow-sm dark:bg-white dark:text-zinc-900">
            <QrCode className="h-16 w-16 text-zinc-900" />
            <span className="mt-3 text-[10px] font-mono font-bold tracking-widest uppercase text-zinc-500">
              SCAN TO GIVE
            </span>
            <span className="text-sm font-bold font-mono text-zinc-900 tabular-nums">
              NPR {amount.toLocaleString()}
            </span>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Scan with eSewa / Khalti / Mobile Banking App
            </h4>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Directly credited to <strong className="text-foreground">{fund}</strong>. Digital receipt auto-saves to your profile upon completion.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleGenerate} className="space-y-4 text-xs">
          <Input
            label="Offering Amount (NPR)"
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            required
          />

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Target Fund
            </label>
            <select
              value={fund}
              onChange={(e) => setFund(e.target.value)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring dark:bg-[#12131A] dark:border-[#1E202E]"
            >
              <option value="General Operating Fund">General Operating Fund</option>
              <option value="Building Project Fund">Building Project Fund</option>
              <option value="Missions & Outreach">Missions & Outreach</option>
              <option value="Youth Ministry">Youth Ministry</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Payment Gateway
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["FONEPAY_QR", "ESEWA", "KHALTI"] as const).map((m) => {
                const isSelected = method === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`py-2 px-1 text-center font-medium text-xs rounded-lg border transition-colors ${
                      isSelected
                        ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900 font-semibold"
                        : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/50 dark:bg-[#12131A] dark:border-[#1E202E]"
                    }`}
                  >
                    {m.replace("_", " ")}
                  </button>
                );
              })}
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
};
