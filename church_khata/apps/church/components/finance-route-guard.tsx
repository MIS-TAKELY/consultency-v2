"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, Lock } from "lucide-react";
import { Button, Card } from "@church-khata/ui";
import { ChurchUserRole } from "./church-sidebar";
import { useBranchContext } from "../lib/branch-context";

export interface FinanceRouteGuardProps {
  children: React.ReactNode;
  userRole?: ChurchUserRole;
  branchId?: string;
  /**
   * When true, Branch Heads may enter (branch-scoped Smart Khata ledger & recording).
   * Consolidated modules (Financial Statements, Monthly Pack) leave this false.
   */
  allowBranchHead?: boolean;
}

export function FinanceRouteGuard({
  children,
  userRole,
  branchId,
  allowBranchHead = false,
}: FinanceRouteGuardProps) {
  const [role, setRole] = useState<ChurchUserRole | null>(userRole || null);

  let branchCtx: any = null;
  try {
    branchCtx = useBranchContext();
  } catch {}

  useEffect(() => {
    if (userRole) {
      setRole(userRole);
      return;
    }

    // In browser client, detect stored demo role or session role
    if (typeof window !== "undefined") {
      const storedRole = window.localStorage.getItem("ck_user_role") as ChurchUserRole | null;
      if (storedRole) {
        setRole(storedRole);
      }
    }
  }, [userRole]);

  const effectiveRole = userRole || role || branchCtx?.currentRole;
  const targetBranchId =
    branchId !== undefined
      ? branchId
      : userRole
      ? "ALL"
      : branchCtx?.activeBranchId;

  if (effectiveRole === "BRANCH_HEAD" && allowBranchHead) {
    return <>{children}</>;
  }

  if (effectiveRole === "BRANCH_HEAD") {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
        <Card className="max-w-md p-8 border-amber-200/60 bg-amber-50/40 dark:border-amber-900/40 dark:bg-amber-950/20 shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-400">
            <Lock className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Access Denied
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Financial modules are restricted to Church Treasury and Leadership. Branch Pastors are dedicated to spiritual and ministry oversight. Please contact the treasurer for ledger entries.
            </p>
          </div>

          <div className="pt-2">
            <Link href="/">
              <Button variant="default" className="gap-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white">
                <ArrowLeft className="h-4 w-4" />
                <span>Return to Ministry Desk</span>
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  // Head Church leadership is strictly blocked from inspecting local branch cash books
  if (effectiveRole === "CHURCH_HEAD" && targetBranchId && targetBranchId !== "ALL") {
    const liveBranches = Array.isArray(branchCtx?.branches) ? branchCtx.branches : [];
    const branchName =
      liveBranches.find((b: any) => b.id === targetBranchId)?.name || "Selected Branch";
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center" data-testid="branch-finance-quarantine">
        <Card className="max-w-md p-8 border-rose-200/60 bg-rose-50/40 dark:border-rose-900/40 dark:bg-rose-950/20 shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-400">
            <Lock className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Branch Finances are Confidential
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Branch Finances are Confidential: Local cash books, collections, and expense vouchers are quarantined to local branch management. Head Church leadership cannot inspect private branch cash registers.
            </p>
            <p className="text-xs text-muted-foreground font-medium pt-1">
              Active Scope: <span className="font-semibold text-foreground">{branchName}</span> &bull; Quarantined
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <Link href="/finance">
              <Button variant="default" className="w-full gap-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white">
                <ArrowLeft className="h-4 w-4" />
                <span>Return to Consolidated Network View</span>
              </Button>
            </Link>
            <Link href="/">
              <Button variant="ghost" className="w-full text-xs text-muted-foreground hover:text-foreground">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

