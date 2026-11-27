import React from "react";
import { FinanceRouteGuard } from "../../components/finance-route-guard";

export default function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Branch Heads may use the branch-scoped Smart Khata (ledger + offering/expense recording).
  // Consolidated sub-routes (e.g. /finance/reports) re-apply the strict guard in their own layout.
  return <FinanceRouteGuard allowBranchHead>{children}</FinanceRouteGuard>;
}
