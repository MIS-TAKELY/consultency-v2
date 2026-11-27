import React from "react";
import { Skeleton, Card } from "@church-khata/ui";

export default function AdminLoading() {
  return (
    <div className="space-y-8 p-6 animate-pulse" data-testid="admin-page-skeleton">
      {/* Header skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-4 w-80" />
      </div>

      {/* 4 Metric KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="p-5 space-y-3 bg-white">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-40" />
          </Card>
        ))}
      </div>

      {/* Main Table Card */}
      <Card className="p-6 space-y-4 bg-white">
        <div className="flex items-center justify-between pb-2 border-b border-border/40">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-8 w-28" />
        </div>
        <div className="space-y-3 pt-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
}

