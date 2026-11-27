"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Card, Button, Input } from "@church-khata/ui";
import { CheckCircle2, Send, ArrowRight } from "lucide-react";
import { memberApiClient } from "../../lib/api-client";

export default function MemberTransferRequestPage() {
  const [destBranch, setDestBranch] = useState("Pokhara Lakeside Branch");
  const [reason, setReason] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    memberApiClient.transfer
      .applyTransfer({
        destBranch,
        reason,
      })
      .catch(() => {});
    setIsSubmitted(true);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Apply for Church Relocation
        </h1>
        <p className="text-xs text-muted-foreground">
          Request official transfer clearance to another branch or denomination.
        </p>
      </div>

      {isSubmitted ? (
        <Card className="p-6 text-center space-y-3 border border-emerald-200 bg-emerald-50/20 dark:border-emerald-900/40 dark:bg-emerald-950/20 shadow-sm">
          <div className="mx-auto h-12 w-12 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="font-semibold text-base text-foreground">
            Transfer Request Submitted!
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Your application has been routed to <strong className="text-foreground">Pastor Samuel Thapa</strong> at Kathmandu Central Hall for financial and pastoral clearance.
          </p>
          <div className="pt-2">
            <Link href="/">
              <Button size="sm" variant="primary" className="text-xs font-semibold">
                Return to Home
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="p-5 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Destination Church Branch
              </label>
              <select
                value={destBranch}
                onChange={(e) => setDestBranch(e.target.value)}
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring dark:bg-[#12131A] dark:border-[#1E202E]"
              >
                <option value="Pokhara Lakeside Branch">Pokhara Lakeside Branch</option>
                <option value="Lalitpur Grace Fellowship">Lalitpur Grace Fellowship</option>
                <option value="Bhaktapur Outreach Center">Bhaktapur Outreach Center</option>
                <option value="Other External Church">Other Denomination / City</option>
              </select>
            </div>

            <Input
              label="Reason for Relocation"
              placeholder="e.g. Relocating for employment / higher education"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />

            <div className="rounded-lg bg-muted/50 p-3 border border-border text-muted-foreground dark:bg-muted/20 dark:border-[#1E202E] space-y-1.5">
              <span className="font-semibold text-foreground block">What happens next?</span>
              <p>1. Your home branch will verify no unfulfilled financial pledges remain.</p>
              <p>2. A digitally signed pastoral letter of clearance is created.</p>
              <p>3. Your family connections remain linked in the church database.</p>
            </div>

            <Button type="submit" variant="primary" className="w-full text-xs font-semibold">
              <Send className="h-3.5 w-3.5 mr-1.5" />
              Submit Relocation Application
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
