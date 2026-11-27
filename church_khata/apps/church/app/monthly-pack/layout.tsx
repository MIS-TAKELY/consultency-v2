import React from "react";
import { FinanceRouteGuard } from "../../components/finance-route-guard";

export default function MonthlyPackLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <FinanceRouteGuard>{children}</FinanceRouteGuard>;
}

