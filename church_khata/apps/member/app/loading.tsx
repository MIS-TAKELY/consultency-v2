import React from "react";
import { Skeleton, Card } from "@church-khata/ui";

export default function MemberLoading() {
  return (
    <div className="space-y-5 p-4 max-w-md mx-auto animate-pulse" data-testid="member-page-skeleton">
      {/* Member greeting skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-3 w-48" />
        </div>
        <Skeleton className="h-10 w-10 rounded-full" />
      </div>

      {/* Main card skeleton */}
      <Card className="p-5 space-y-4 bg-white">
        <div className="flex justify-between items-center">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-16" />
        </div>
        <Skeleton className="h-8 w-40" />
        <div className="pt-2">
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </Card>

      {/* Upcoming duty card skeleton */}
      <Card className="p-5 space-y-3 bg-white">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3 w-36" />
      </Card>
    </div>
  );
}

