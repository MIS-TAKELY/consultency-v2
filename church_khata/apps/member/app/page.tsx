"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, Button, Badge, Skeleton } from "@church-khata/ui";
import { mockMemberSession } from "../lib/mock-member-portal-data";
import { memberApiClient, isMockOrTest, shouldStartInLoadingState } from "../lib/api-client";
import { QrOfferingSheet } from "../components/qr-offering-sheet";
import { QrCode, Wallet, Calendar, ArrowLeftRight } from "lucide-react";

export function MemberHomeSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" data-testid="member-home-skeleton">
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-3 w-48" />
        </div>
        <Skeleton className="h-10 w-10 rounded-lg" />
      </div>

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

      <Card className="p-5 space-y-3 bg-white">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-3 w-36" />
      </Card>
    </div>
  );
}

export default function MemberHomePage() {
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [profile, setProfile] = useState(() =>
    isMockOrTest()
      ? mockMemberSession
      : {
          id: "",
          name: "Church Member",
          memberCode: "---",
          phone: "",
          branchName: "Church",
        }
  );
  const [duties, setDuties] = useState(() =>
    isMockOrTest() ? mockMemberSession.duties : []
  );
  const [isQrOpen, setIsQrOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      memberApiClient.profile.getMe(),
      memberApiClient.roster.getMyDuties(),
    ])
      .then(([data, dutiesData]) => {
        if (!mounted) return;
        if (data) {
          setProfile((prev) => ({
            ...prev,
            id: data.id || prev.id,
            name: data.name || prev.name,
            memberCode: data.memberCode || prev.memberCode,
            phone: data.phone || prev.phone,
            branchName: data.branchName || prev.branchName,
          }));
        }
        if (Array.isArray(dutiesData)) {
          setDuties(dutiesData);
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
    return <MemberHomeSkeleton />;
  }

  const upcomingDuty = duties.length > 0 ? duties[0] : null;

  return (
    <div className="space-y-5">
      {/* Member Greeting Banner */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs text-muted-foreground">Grace &amp; Peace,</span>
          <h1 className="text-lg font-bold text-foreground tracking-tight">
            {profile.name}
          </h1>
          <p className="text-[11px] text-muted-foreground">
            {profile.branchName} &bull; Member #{profile.memberCode}
          </p>
        </div>
        <Link href="/attendance">
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-center shadow-sm hover:bg-muted/50 transition-colors dark:bg-[#12131A] dark:border-[#1E202E]">
            <QrCode className="h-4 w-4 text-foreground" />
            <span className="text-xs font-semibold text-foreground">QR Check-in</span>
          </div>
        </Link>
      </div>

      {/* Quick Action Give Button Banner - Serene Pure White Card */}
      <Card className="p-5 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
              Sunday Giving &amp; Tithes
            </span>
            <h3 className="text-lg font-bold text-foreground mt-0.5">
              Stewardship Offering
            </h3>
          </div>
          <div className="h-9 w-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-foreground">
            <Wallet className="h-4 w-4" />
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
          Give via eSewa, Fonepay, or Khalti with instant digital receipts recorded to your member khata.
        </p>
        <div className="mt-4">
          <Button
            variant="primary"
            className="w-full text-xs font-semibold"
            onClick={() => setIsQrOpen(true)}
          >
            <QrCode className="h-4 w-4 mr-1.5" />
            Give Offering
          </Button>
        </div>
      </Card>

      {/* Assigned Duty Alert */}
      {upcomingDuty && (
        <Card className="p-4 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Upcoming Ministry Assignment
                </span>
                <h4 className="font-semibold text-sm text-foreground mt-0.5">
                  {upcomingDuty.role}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {upcomingDuty.serviceName} &bull; {upcomingDuty.dateBs} BS
                </p>
              </div>
            </div>
            <Link href="/roster">
              <Button size="sm" variant="outline" className="text-xs">
                <ArrowLeftRight className="h-3.5 w-3.5 mr-1" />
                Swap
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Announcements */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Church Announcements
        </h3>
        {isMockOrTest() ? (
          <Card className="p-4 space-y-2 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-[10px] font-medium">
                Youth Outreach
              </Badge>
              <span className="text-[11px] text-muted-foreground">2083-08-10 BS</span>
            </div>
            <h4 className="text-xs font-semibold text-foreground">
              Saturday Combined Youth Camp in Pokhara
            </h4>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Registration closes this Wednesday. Transport leaves Kathmandu at 06:00 AM.
            </p>
          </Card>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-xs text-muted-foreground dark:bg-[#12131A] dark:border-[#1E202E]">
            No active announcements for this church branch yet.
          </div>
        )}
      </div>

      {/* QR Offering Sheet Modal */}
      <QrOfferingSheet isOpen={isQrOpen} onClose={() => setIsQrOpen(false)} />
    </div>
  );
}
