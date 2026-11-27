"use client";

import React, { useState } from "react";
import { Modal, Button } from "@church-khata/ui";
import {
  FileCheck,
  FileText,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Download,
} from "lucide-react";
import { processTransferClearance } from "../lib/mock-members-data";

export interface TransferClearanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  memberId: string;
  memberName: string;
  currentBranch: string;
  destinationBranch: string;
  onClearanceCompleted?: (notes?: string, financialCleared?: boolean) => void;
}

export const TransferClearanceModal: React.FC<TransferClearanceModalProps> = ({
  isOpen,
  onClose,
  memberId,
  memberName,
  currentBranch,
  destinationBranch,
  onClearanceCompleted,
}) => {
  const [attestation, setAttestation] = useState(
    "Member in continuous good standing, baptized believer, and faithful steward."
  );
  const [financialCleared, setFinancialCleared] = useState(true);
  const [certificateResult, setCertificateResult] = useState<string | null>(null);

  const handleApprove = () => {
    const res = processTransferClearance(
      memberId,
      currentBranch,
      destinationBranch,
      attestation,
      financialCleared
    );
    setCertificateResult(res.certificateText);
  };

  const handleModalClose = () => {
    if (certificateResult) {
      onClearanceCompleted?.(attestation, financialCleared);
    }
    setCertificateResult(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleModalClose}
      title="Member Relocation Clearance Sign-Off"
      maxWidth="lg"
      footer={
        certificateResult ? (
          <div className="flex w-full items-center justify-end gap-2.5">
            <Button variant="outline" className="gap-2">
              <Download className="h-4 w-4" />
              <span>Download PDF</span>
            </Button>
            <Button onClick={handleModalClose}>
              Done & Close
            </Button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-end gap-2.5">
            <Button variant="outline" onClick={handleModalClose}>
              Cancel
            </Button>
            <Button onClick={handleApprove} className="gap-2">
              <FileCheck className="h-4 w-4" />
              <span>Issue Clearance & Seal Certificate</span>
            </Button>
          </div>
        )
      }
    >
      {certificateResult ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Clearance packet cryptographically generated and dispatched to {destinationBranch}.</span>
          </div>
          <pre className="rounded-lg border border-border bg-muted/60 p-4 text-[11px] font-mono leading-relaxed text-foreground overflow-x-auto whitespace-pre-wrap dark:bg-black/60">
            {certificateResult}
          </pre>
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {/* Member Details */}
          <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm text-foreground">{memberName}</span>
              <span className="font-mono text-muted-foreground">ID: {memberId}</span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground pt-1">
              <span>{currentBranch}</span>
              <ArrowRight className="h-3 w-3" />
              <span className="font-semibold text-foreground">{destinationBranch}</span>
            </div>
          </div>

          {/* Financial Audit Checkbox */}
          <div className="rounded-lg border border-border bg-card p-3.5">
            <label className="flex items-start justify-between cursor-pointer gap-3">
              <div>
                <span className="font-semibold text-foreground block">
                  Financial Audit & Stewardship Clearance
                </span>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Verified: No unfulfilled capital pledges, dues, or outstanding petty cash liabilities.
                </p>
              </div>
              <input
                type="checkbox"
                checked={financialCleared}
                onChange={(e) => setFinancialCleared(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
            </label>
          </div>

          {/* Pastoral Attestation */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Pastoral Letter of Attestation
            </label>
            <textarea
              rows={3}
              className="w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              value={attestation}
              onChange={(e) => setAttestation(e.target.value)}
            />
            <span className="text-[11px] text-muted-foreground mt-1 block">
              This endorsement will be permanently sealed inside the member's cryptographic relocation certificate.
            </span>
          </div>
        </div>
      )}
    </Modal>
  );
};
