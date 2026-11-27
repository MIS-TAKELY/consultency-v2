"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, Button, Skeleton } from "@church-khata/ui";
import { mockMemberSession, MemberSession } from "../../lib/mock-member-portal-data";
import { memberApiClient, isMockOrTest, shouldStartInLoadingState } from "../../lib/api-client";
import { QrCode, CheckCircle2, ArrowLeft } from "lucide-react";

export default function MemberAttendanceCheckInPage() {
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [profile, setProfile] = useState<MemberSession>(() =>
    isMockOrTest()
      ? mockMemberSession
      : {
          id: "",
          name: "Church Member",
          phone: "",
          memberCode: "---",
          churchName: "Church",
          branchName: "Church",
          isHeadOfHousehold: false,
          duties: [],
          attendanceStreak: 0,
        }
  );

  useEffect(() => {
    let mounted = true;
    memberApiClient.profile
      .getMe()
      .then((data) => {
        if (mounted && data) {
          setProfile((prev) => ({
            ...prev,
            id: data.id || prev.id,
            name: data.name || prev.name,
            memberCode: data.memberCode || prev.memberCode,
            branchName: data.branchName || prev.branchName,
            attendanceStreak: data.attendanceStreak ?? prev.attendanceStreak ?? 0,
          }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6 text-center animate-pulse" data-testid="attendance-skeleton">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48 mx-auto" />
          <Skeleton className="h-4 w-64 mx-auto" />
        </div>
        <Card className="p-6 mx-auto max-w-xs space-y-4 shadow-sm border border-border bg-card">
          <Skeleton className="h-48 w-48 mx-auto rounded-2xl" />
          <Skeleton className="h-4 w-32 mx-auto" />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-center">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          Digital Check-in Badge
        </h1>
        <p className="text-xs text-muted-foreground">
          Hold up your screen at the sanctuary entrance scanner
        </p>
      </div>

      {/* QR Code Container */}
      <Card className="p-6 mx-auto max-w-xs space-y-4 shadow-sm border border-border bg-card dark:bg-[#12131A] dark:border-[#1E202E]">
        <div className="mx-auto w-48 h-48 bg-white rounded-2xl border border-border flex flex-col items-center justify-center p-4 text-zinc-900 shadow-sm dark:bg-white dark:text-zinc-900">
          <QrCode className="h-20 w-20 text-zinc-900" />
          <span className="mt-3 text-xs font-mono font-bold tracking-widest uppercase text-zinc-800">
            {profile.memberCode}
          </span>
          <span className="text-[10px] text-zinc-500 font-mono">
            {`ID: ${profile.id}`}
          </span>
        </div>

        <div>
          <h3 className="font-bold text-sm text-foreground">
            {profile.name}
          </h3>
          <p className="text-xs text-muted-foreground">
            {profile.branchName}
          </p>
        </div>

        <div className="inline-flex items-center justify-center gap-1.5 w-full rounded-lg bg-emerald-50/60 py-2 px-3 text-xs font-medium text-emerald-800 border border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{`${profile.attendanceStreak || 8} Consecutive Sundays Attended`}</span>
        </div>
      </Card>

      <div className="pt-2">
        <Link href="/">
          <Button variant="outline" className="w-full text-xs">
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
            Back to Home
          </Button>
        </Link>
      </div>
    </div>
  );
}
