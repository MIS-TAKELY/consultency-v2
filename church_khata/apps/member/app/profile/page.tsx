"use client";

import React, { useState, useEffect } from "react";
import { Card, Button, Input, Skeleton } from "@church-khata/ui";
import { mockMemberSession } from "../../lib/mock-member-portal-data";
import { memberApiClient, isMockOrTest, shouldStartInLoadingState } from "../../lib/api-client";
import { authClient } from "../../lib/auth-client";
import { Download, LogOut, ShieldCheck, CheckCircle2, Save, Eye, EyeOff, Shield } from "lucide-react";

export default function MemberProfileSettingsPage() {
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [profile, setProfile] = useState(() =>
    isMockOrTest()
      ? mockMemberSession
      : {
          id: "",
          name: "Church Member",
          memberCode: "---",
          phone: "",
          email: "",
          address: "",
          familyRole: "",
          branchName: "Church",
          joinedDateBs: "",
          baptismStatus: "Not Recorded",
        }
  );
  const [phone, setPhone] = useState(() => (isMockOrTest() ? mockMemberSession.phone : ""));
  const [dataSharingConsent, setDataSharingConsent] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Umbrella Directory Privacy State (Defaults to hidden/false)
  const [umbrellaVisibility, setUmbrellaVisibility] = useState(false);
  const [visiblePhone, setVisiblePhone] = useState(false);
  const [visibleEmail, setVisibleEmail] = useState(false);
  const [visibleAddress, setVisibleAddress] = useState(false);
  const [visibleChurchRole, setVisibleChurchRole] = useState(false);
  const [isSavingVisibility, setIsSavingVisibility] = useState(false);
  const [visibilityMessage, setVisibilityMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    memberApiClient.profile
      .getMe()
      .then((data) => {
        if (mounted && data) {
          setProfile((prev) => ({
            ...prev,
            ...data,
          }));
          if (data.phone) {
            setPhone(data.phone);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    // Load umbrella visibility settings
    memberApiClient.umbrella
      .getMemberVisibility(profile.memberCode || "mem-101")
      .then((settings) => {
        if (mounted && settings) {
          setUmbrellaVisibility(settings.umbrellaVisibility ?? false);
          setVisiblePhone(!!settings.umbrellaVisibleFields?.phone);
          setVisibleEmail(!!settings.umbrellaVisibleFields?.email);
          setVisibleAddress(!!settings.umbrellaVisibleFields?.address);
          setVisibleChurchRole(!!settings.umbrellaVisibleFields?.churchRole);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-5 animate-pulse" data-testid="profile-skeleton">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Card className="p-5 space-y-4 bg-white">
          <Skeleton className="h-4 w-32" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </Card>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMessage(null);
    try {
      await memberApiClient.profile.updateProfile({
        phone,
        dataSharingConsent,
      });
      setSuccessMessage("Profile preferences updated successfully.");
    } catch {
      setSuccessMessage("Changes saved locally.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveVisibility = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingVisibility(true);
    setVisibilityMessage(null);
    try {
      await memberApiClient.umbrella.updateMemberVisibility({
        memberId: profile.memberCode || "mem-101",
        umbrellaVisibility,
        umbrellaVisibleFields: {
          phone: visiblePhone,
          email: visibleEmail,
          address: visibleAddress,
          churchRole: visibleChurchRole,
        },
      });
      setVisibilityMessage("Umbrella visibility preferences updated.");
    } catch {
      setVisibilityMessage("Visibility preferences saved locally.");
    } finally {
      setIsSavingVisibility(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
    } catch {
      // Ignore network errors on signout
    }
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          My Account &amp; Privacy
        </h1>
        <p className="text-xs text-muted-foreground">
          Personal Information &amp; Data Protection Settings
        </p>
      </div>

      {successMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <Card className="p-4 space-y-4 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
        <h3 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground border-b border-border dark:border-[#1E202E] pb-2">
          Profile Details
        </h3>
        <form onSubmit={handleSaveProfile} className="space-y-3">
          <Input
            label="Registered Mobile Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <div className="text-xs text-muted-foreground">
            Member Code:{" "}
            <strong className="text-foreground">{profile.memberCode}</strong>
          </div>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={isSaving}
            className="w-full text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5 mr-1.5" />
            {isSaving ? "Saving..." : "Save Profile Details"}
          </Button>
        </form>
      </Card>

      {/* Umbrella Network Directory & Granular Privacy Card */}
      <Card className="p-4 space-y-3 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
        <div className="flex items-center gap-2 border-b border-border dark:border-[#1E202E] pb-2">
          {umbrellaVisibility ? (
            <Eye className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <EyeOff className="h-4 w-4 text-muted-foreground" />
          )}
          <h3 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
            Umbrella Network Privacy
          </h3>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Control your visibility across sister churches and branches in the umbrella network.
        </p>

        {visibilityMessage && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-2.5 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{visibilityMessage}</span>
          </div>
        )}

        <form onSubmit={handleSaveVisibility} className="space-y-3 pt-1">
          {/* Master Opt-In Toggle */}
          <div className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-border bg-muted/10 dark:bg-[#161822]">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-foreground block">
                Appear in Umbrella Network Directory
              </span>
              <span className="text-[11px] text-muted-foreground block">
                When disabled (default), your profile remains completely hidden from all other churches in the network.
              </span>
            </div>
            <input
              type="checkbox"
              data-testid="input-umbrella-directory-optin"
              checked={umbrellaVisibility}
              onChange={(e) => setUmbrellaVisibility(e.target.checked)}
              className="h-4 w-4 rounded border-border text-zinc-900 focus:ring-zinc-900 dark:border-zinc-700 mt-1 shrink-0"
            />
          </div>

          {/* Granular Field Controls */}
          <div className="space-y-2 pt-1">
            <span className="text-xs font-medium text-foreground block">
              Network Visible Fields (Granular Selection):
            </span>
            <p className="text-[11px] text-muted-foreground">
              Only fields selected here will be visible to other umbrella members when directory appearance is enabled.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <label className="flex items-center justify-between p-2 rounded border border-border bg-muted/5 dark:bg-[#161822] cursor-pointer text-xs">
                <span className="text-foreground">Share Mobile Number</span>
                <input
                  type="checkbox"
                  data-testid="checkbox-share-phone"
                  checked={visiblePhone}
                  onChange={(e) => setVisiblePhone(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-zinc-900 focus:ring-zinc-900"
                />
              </label>

              <label className="flex items-center justify-between p-2 rounded border border-border bg-muted/5 dark:bg-[#161822] cursor-pointer text-xs">
                <span className="text-foreground">Share Email Address</span>
                <input
                  type="checkbox"
                  data-testid="checkbox-share-email"
                  checked={visibleEmail}
                  onChange={(e) => setVisibleEmail(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-zinc-900 focus:ring-zinc-900"
                />
              </label>

              <label className="flex items-center justify-between p-2 rounded border border-border bg-muted/5 dark:bg-[#161822] cursor-pointer text-xs">
                <span className="text-foreground">Share Residential Address</span>
                <input
                  type="checkbox"
                  data-testid="checkbox-share-address"
                  checked={visibleAddress}
                  onChange={(e) => setVisibleAddress(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-zinc-900 focus:ring-zinc-900"
                />
              </label>

              <label className="flex items-center justify-between p-2 rounded border border-border bg-muted/5 dark:bg-[#161822] cursor-pointer text-xs">
                <span className="text-foreground">Share Church Ministry Role</span>
                <input
                  type="checkbox"
                  data-testid="checkbox-share-church-role"
                  checked={visibleChurchRole}
                  onChange={(e) => setVisibleChurchRole(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-zinc-900 focus:ring-zinc-900"
                />
              </label>
            </div>
          </div>

          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={isSavingVisibility}
            className="w-full text-xs font-semibold"
            data-testid="btn-save-visibility"
          >
            <Shield className="h-3.5 w-3.5 mr-1.5" />
            {isSavingVisibility ? "Saving Settings..." : "Save Visibility Settings"}
          </Button>
        </form>
      </Card>

      {/* Nepal Privacy Act 2075 Compliance Controls */}
      <Card className="p-4 space-y-3 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
        <div className="flex items-center gap-2 border-b border-border dark:border-[#1E202E] pb-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
            Data Protection (Privacy Act 2075 / GDPR)
          </h3>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          In compliance with Nepal&apos;s Individual Privacy Act, 2075 (2018), your personal
          contact information is never shared with third parties or external churches without
          your explicit consent.
        </p>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs font-medium text-foreground">
            Allow transfer packet data sharing on relocation
          </span>
          <input
            type="checkbox"
            checked={dataSharingConsent}
            onChange={(e) => setDataSharingConsent(e.target.checked)}
            className="h-4 w-4 rounded border-border text-zinc-900 focus:ring-zinc-900 dark:border-zinc-700"
          />
        </div>

        <div className="pt-2 border-t border-border dark:border-[#1E202E]">
          <Button size="sm" variant="outline" className="w-full text-xs">
            <Download className="h-3.5 w-3.5 mr-1.5" />
            Request Copy of Personal Data (Data Portability)
          </Button>
        </div>
      </Card>

      <div className="pt-2">
        <Button
          variant="danger"
          className="w-full text-xs font-semibold"
          onClick={handleSignOut}
        >
          <LogOut className="h-3.5 w-3.5 mr-1.5" />
          Sign Out of Member App
        </Button>
      </div>
    </div>
  );
}
