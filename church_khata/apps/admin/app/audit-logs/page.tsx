"use client";

import React, { useState, useEffect } from "react";
import { Table, Badge, Button, Input, Skeleton } from "@church-khata/ui";
import { mockAuditLogs, AuditLogItem } from "../../lib/mock-admin-data";
import { adminApiClient, isMockEnabled, shouldStartInLoadingState } from "../../lib/api-client";

export default function SecurityAuditLogsPage() {
  const isMock = isMockEnabled();
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [logs, setLogs] = useState<AuditLogItem[]>(() => (isMock ? mockAuditLogs : []));
  const [filter, setFilter] = useState("");

  useEffect(() => {
    let mounted = true;
    adminApiClient.auditLogs
      .getAuditLogs()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setLogs(data);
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

  const filteredLogs = logs.filter(
    (l) =>
      l.action.toLowerCase().includes(filter.toLowerCase()) ||
      l.actorName.toLowerCase().includes(filter.toLowerCase()) ||
      l.tenantName.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Security & Audit Trail
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Immutable log of all tenant management, permission grants, member clearances, and system events.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => adminApiClient.auditLogs.exportCsv(filteredLogs)}
          title="Export displayed audit trail records as CSV"
        >
          Export Compliance CSV
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="w-full max-w-sm">
          <Input
            placeholder="Search by action, actor, or church..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Showing {filteredLogs.length} audit events
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3 bg-white p-6 rounded-lg border border-border animate-pulse">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <Table
          data={filteredLogs}
          keyExtractor={(item) => item.id}
          columns={[
          {
            key: "timestamp",
            header: "Timestamp (UTC)",
            render: (item) => (
              <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
                {item.timestamp}
              </span>
            ),
          },
          {
            key: "actorName",
            header: "Actor",
            render: (item) => (
              <div>
                <span className="font-semibold text-xs text-slate-900 dark:text-white block">
                  {item.actorName}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {item.actorRole}
                </span>
              </div>
            ),
          },
          {
            key: "tenantName",
            header: "Tenant Scope",
            render: (item) => <span className="text-xs">{item.tenantName}</span>,
          },
          {
            key: "action",
            header: "Event Action",
            render: (item) => (
              <span className="font-mono text-xs text-slate-800 dark:text-slate-200">
                {item.action}
              </span>
            ),
          },
          {
            key: "ipAddress",
            header: "Source IP",
            render: (item) => (
              <span className="font-mono text-xs text-slate-500">
                {item.ipAddress}
              </span>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (item) => (
              <Badge variant={item.status === "SUCCESS" ? "success" : "danger"}>
                {item.status}
              </Badge>
            ),
          },
        ]}
      />
      )}
    </div>
  );
}

