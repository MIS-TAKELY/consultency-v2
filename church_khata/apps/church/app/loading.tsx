import React from "react";
import { Skeleton, Card } from "@church-khata/ui";

export default function ChurchLoading() {
  return (
    <div className="space-y-6 p-6 animate-pulse" data-testid="church-page-skeleton">
      {/* Header bar skeleton */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-36" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-32" />
        </div>
      </div>

      {/* 3 KPI cards skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5 space-y-3 bg-white">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-3 w-40" />
        </Card>
        <Card className="p-5 space-y-3 bg-white">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-3 w-36" />
        </Card>
        <Card className="p-5 space-y-3 bg-white">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-32" />
        </Card>
      </div>

      {/* Main content table card skeleton */}
      <Card className="p-6 space-y-4 bg-white">
        <div className="flex items-center justify-between pb-2 border-b border-border/40">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="space-y-3 pt-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </Card>
    </div>
  );
}

