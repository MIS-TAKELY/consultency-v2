import React from "react";
import { FinanceRouteGuard } from "../../../components/finance-route-guard";

export default function FinanceReportsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Consolidated financial statements remain restricted to Treasury & Leadership.
  return <FinanceRouteGuard>{children}</FinanceRouteGuard>;
}
