"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, Badge, buttonVariants } from "@church-khata/ui";
import {
  Building2,
  Users,
  CreditCard,
  Zap,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";
import {
  mockPlatformMetrics,
  mockTenants,
  mockAuditLogs,
  PlatformMetrics,
  TenantRecord,
  AuditLogItem,
} from "../lib/mock-admin-data";
import { adminApiClient, isMockEnabled, shouldStartInLoadingState } from "../lib/api-client";
import { getTenantPortalUrl } from "../lib/portal-url";
import { AdminDashboardSkeleton } from "../components/admin-dashboard-skeleton";

export default function SuperAdminDashboard(props?: any) {
  const loading = props?.loading;
  const isMock = isMockEnabled();
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (loading !== undefined) return loading;
    return shouldStartInLoadingState();
  });
  const [metrics, setMetrics] = useState<PlatformMetrics>(() =>
    isMock
      ? mockPlatformMetrics
      : {
          activeTenants: 0,
          totalBranches: 0,
          totalCongregants: 0,
          mrr: 0,
          mrrCurrency: "NPR",
          uptimePercent: 99.98,
          systemHealth: "OPTIMAL",
        }
  );
  const [tenants, setTenants] = useState<TenantRecord[]>(() => (isMock ? mockTenants : []));
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(() => (isMock ? mockAuditLogs : []));

  useEffect(() => {
    let mounted = true;
    Promise.all([
      adminApiClient.metrics.getMetrics(),
      adminApiClient.tenants.getTenants(),
      adminApiClient.auditLogs.getAuditLogs(),
    ])
      .then(([liveMetrics, liveTenants, liveLogs]) => {
        if (mounted) {
          if (liveMetrics) setMetrics(liveMetrics);
          if (Array.isArray(liveTenants)) setTenants(liveTenants);
          if (Array.isArray(liveLogs)) setAuditLogs(liveLogs);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (isLoading) {
    return <AdminDashboardSkeleton />;
  }

  const pendingTenants = tenants.filter((t) => t.status === "PENDING_APPROVAL");

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time metrics, active tenant churches, and system health across the Church Khata network.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/tenants" className={buttonVariants({ variant: "primary" })}>
            + Onboard New Church
          </Link>
          <Link href="/audit-logs" className={buttonVariants({ variant: "outline" })}>
            View Audit Logs
          </Link>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active Tenants
            </span>
            <Building2 className="h-4 w-4 text-[#4F46E5] dark:text-[#818CF8]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {metrics.activeTenants}
            </span>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Active
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {metrics.totalBranches} physical branches
          </p>
        </Card>

        <Card className="hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Congregants
            </span>
            <Users className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {metrics.totalCongregants.toLocaleString()}
            </span>
            <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Profiles
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Nepal &amp; regional network
          </p>
        </Card>

        <Card className="hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Monthly SaaS MRR
            </span>
            <CreditCard className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {metrics.mrrCurrency} {metrics.mrr.toLocaleString()}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tier subscription run rate
          </p>
        </Card>

        <Card className="hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Platform Uptime
            </span>
            <Zap className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
              {metrics.uptimePercent}%
            </span>
            <Badge variant="success">Healthy</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            PostgreSQL &amp; API operational
          </p>
        </Card>
      </div>

      {/* Pending Tenant Approvals Alert (if any) */}
      {pendingTenants.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                  {pendingTenants.length} Church Application Pending Review
                </h4>
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  {pendingTenants[0].name} ({pendingTenants[0].denomination}) submitted registration.
                </p>
              </div>
            </div>
            <Link
              href="/tenants"
              className={buttonVariants({
                size: "sm",
                variant: "outline",
                className: "border-amber-300 dark:border-amber-700",
              })}
            >
              Review Application
            </Link>
          </div>
        </div>
      )}

      {/* Two Column Layout: Active Churches & Recent Audit Logs */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Active Churches List (2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Tenant Churches Directory
            </h2>
            <Link href="/tenants" className="text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#818CF8]">
              View all ({tenants.length}) &rarr;
            </Link>
          </div>

          <div className="space-y-3">
            {tenants.length === 0 ? (
              <Card className="p-8 text-center border-dashed">
                <Building2 className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No Church Tenants Onboarded Yet
                </p>
                <p className="text-xs text-slate-500 mt-1 mb-3">
                  Onboard your first church to start managing multi-tenant branches.
                </p>
                <Link
                  href="/tenants"
                  className={buttonVariants({
                    size: "sm",
                    className: "bg-[#4F46E5] hover:bg-[#4338CA] text-white",
                  })}
                >
                  Onboard First Church
                </Link>
              </Card>
            ) : (
              tenants.slice(0, 4).map((tenant) => (
                <Card key={tenant.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-slate-700 text-sm dark:bg-[#181A24] dark:text-slate-300 shrink-0">
                      <Building2 className="h-5 w-5 text-[#4F46E5] dark:text-[#818CF8]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-slate-900 dark:text-white text-sm">
                          {tenant.name}
                        </h3>
                        <Badge
                          variant={
                            tenant.status === "ACTIVE"
                              ? "success"
                              : tenant.status === "PENDING_APPROVAL"
                              ? "warning"
                              : tenant.status === "ARCHIVED"
                              ? "neutral"
                              : "danger"
                          }
                        >
                          {tenant.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {tenant.denomination} &bull; {tenant.branchesCount} branch{tenant.branchesCount > 1 ? "es" : ""} &bull; {tenant.totalMembers} members
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <span className="text-xs font-mono font-semibold px-2 py-1 rounded bg-slate-100 dark:bg-[#181A24] text-slate-700 dark:text-slate-300">
                      {tenant.subscriptionPlan}
                    </span>
                    <a
                      href={getTenantPortalUrl(tenant.slug, (tenant as any).customDomain)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                    >
                      <span>Portal</span>
                      <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                    <Link
                      href={`/tenants/${tenant.id}`}
                      className={buttonVariants({ size: "sm", variant: "outline" })}
                    >
                      Manage
                    </Link>
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>

        {/* Security & Audit Trail (1 col) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Live Security Audits
            </h2>
            <Link href="/audit-logs" className="text-xs font-semibold text-[#4F46E5] hover:underline dark:text-[#818CF8]">
              Full Log &rarr;
            </Link>
          </div>

          <Card className="divide-y divide-slate-100 dark:divide-[#1E202E] p-0">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No security audit events recorded yet.
              </div>
            ) : (
              auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {log.actorName}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {log.timestamp.includes("T") ? `${log.timestamp.split("T")[1]?.slice(0, 8)} UTC` : log.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-mono">
                    {log.action}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-400 pt-1">
                    <span>{log.tenantName}</span>
                    <Badge variant={log.status === "SUCCESS" ? "neutral" : "danger"}>
                      {log.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
