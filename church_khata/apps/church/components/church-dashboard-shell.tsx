"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle, Button, Badge } from "@church-khata/ui";
import { Menu, X, Building2, ChevronRight, LogOut } from "lucide-react";
import { ChurchSidebar } from "./church-sidebar";
import { NotificationDropdown } from "./notification-dropdown";
import { AddBranchModal } from "./add-branch-modal";
import { BranchProvider, ChurchRole } from "../lib/branch-context";
import { authClient } from "../lib/auth-client";
import {
  ChurchUserSession,
  getStoredSession,
  clearStoredSession,
} from "../lib/auth-session";
import {
  extractTenantSlug,
  formatTenantShortName,
  getTenantInitials,
  getBranchTenantMeta,
  BranchTenantMeta,
} from "../lib/tenant-context";

export interface ChurchDashboardShellProps {
  children?: React.ReactNode;
  tenantSlug?: string;
  tenantName?: string;
  tenantInitials?: string;
  initialRole?: ChurchRole;
  initialBranchId?: string;
}

interface ChurchDashboardShellInnerProps {
  children?: React.ReactNode;
  currentRole: ChurchRole;
  currentTenantName: string;
  currentTenantInitials: string;
  resolvedSlug: string | null;
  branchMeta: BranchTenantMeta | null;
  isDedicatedBranchDomain: boolean;
  onLogout: () => Promise<void>;
}

function ChurchDashboardShellInner({
  children,
  currentRole,
  currentTenantName,
  currentTenantInitials,
  resolvedSlug,
  branchMeta,
  isDedicatedBranchDomain,
  onLogout,
}: ChurchDashboardShellInnerProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAddBranchModalOpen, setIsAddBranchModalOpen] = useState(false);

  const canAddBranch = !isDedicatedBranchDomain && currentRole === "CHURCH_HEAD";

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Left Sidebar (Sticky w-64) */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-border bg-card sticky top-0 h-screen z-30">
        <ChurchSidebar
          currentRole={currentRole}
          onLogout={onLogout}
          tenantSlug={resolvedSlug || undefined}
          tenantName={currentTenantName}
          tenantInitials={currentTenantInitials}
          isDedicatedBranchDomain={isDedicatedBranchDomain}
        />
      </aside>

      {/* Main Layout Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Desktop Sticky Header Bar (Pinned Context & Notifications) */}
        <header className="hidden md:flex h-14 items-center justify-between border-b border-border bg-card/90 px-6 backdrop-blur sticky top-0 z-20">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Building2 className="h-4 w-4 text-[#4F46E5] dark:text-[#818CF8]" />
            <span className="font-semibold text-foreground">{currentTenantName}</span>
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
            <span className="font-semibold text-foreground text-xs" data-testid="active-branch-name">
              {isDedicatedBranchDomain && branchMeta
                ? branchMeta.name
                : currentRole === "CHURCH_HEAD"
                ? "All Branches"
                : "Assigned Branch"}
            </span>
            {canAddBranch && (
              <button
                type="button"
                onClick={() => setIsAddBranchModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
                title="Add Branch or छोरी मण्डली"
              >
                + Add
              </button>
            )}
            <Badge
              variant="outline"
              className={
                isDedicatedBranchDomain
                  ? "text-[10px] py-0 px-1.5 ml-1 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  : currentRole === "BRANCH_HEAD"
                  ? "text-[10px] py-0 px-1.5 ml-1 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  : currentRole === "TREASURER"
                  ? "text-[10px] py-0 px-1.5 ml-1 border-indigo-500/30 text-indigo-600 dark:text-indigo-400"
                  : "text-[10px] py-0 px-1.5 ml-1 border-[#4F46E5]/20 text-[#4F46E5] dark:text-[#818CF8]"
              }
            >
              {isDedicatedBranchDomain
                ? "Dedicated Branch Portal"
                : currentRole === "CHURCH_HEAD"
                ? "Church Leadership"
                : currentRole === "TREASURER"
                ? "Church Treasury"
                : "Assigned Branch"}
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <NotificationDropdown />
            {/* Authenticated Role Badge (Credential-Locked, No In-App Switcher) */}
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-muted text-foreground"
              data-testid="user-role-badge"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#4F46E5] text-[10px] font-bold text-white">
                {currentRole === "CHURCH_HEAD" ? "CH" : currentRole === "TREASURER" ? "TR" : "BH"}
              </span>
              <span>
                {currentRole === "CHURCH_HEAD"
                  ? "Church Head"
                  : currentRole === "TREASURER"
                  ? "Treasurer"
                  : "Branch Head"}
              </span>
            </div>
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              onClick={onLogout}
              className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20"
              title="Sign out of church session"
              aria-label="Log out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden lg:inline font-medium">Log out</span>
            </Button>
          </div>
        </header>

        {/* Mobile Sticky Top Header */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur md:hidden">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="h-8 w-8"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <Link href="/" className="flex items-center gap-2 font-bold text-zinc-900 dark:text-zinc-100">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#4F46E5] text-xs font-bold text-white shadow-sm">
                {currentTenantInitials}
              </span>
              <span className="text-sm font-semibold tracking-tight">{currentTenantName}</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <NotificationDropdown />
            <div
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#4F46E5] text-[10px] font-bold text-white shadow-sm"
              data-testid="mobile-user-role-badge"
            >
              {currentRole === "CHURCH_HEAD" ? "CH" : currentRole === "TREASURER" ? "TR" : "BH"}
            </div>
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              onClick={onLogout}
              className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20"
              title="Sign out of church session"
              aria-label="Log out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden lg:inline font-medium">Log out</span>
            </Button>
          </div>
        </header>

        {/* Mobile Drawer / Sheet Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-card p-0 shadow-2xl flex flex-col border-r border-border animate-in slide-in-from-left duration-200">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold text-zinc-100 shadow-sm dark:bg-zinc-100 dark:text-zinc-900">
                    {currentTenantInitials}
                  </span>
                  <span className="font-semibold text-sm">{currentTenantName}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <ChurchSidebar
                  currentRole={currentRole}
                  onItemClick={() => setMobileMenuOpen(false)}
                  onLogout={onLogout}
                  tenantSlug={resolvedSlug || undefined}
                  tenantName={currentTenantName}
                  tenantInitials={currentTenantInitials}
                  isDedicatedBranchDomain={isDedicatedBranchDomain}
                  isMobile
                />
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area with Soft Milky White Background */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        {/* Subtle Footer */}
        <footer className="border-t border-border bg-card/40 py-4 px-6 text-center text-xs text-muted-foreground">
          Church Khata &bull; Smart Fund Accounting & Member Stewardship &copy; 2026.
        </footer>
      </div>

      {canAddBranch && (
        <AddBranchModal
          isOpen={isAddBranchModalOpen}
          onClose={() => setIsAddBranchModalOpen(false)}
        />
      )}
    </div>
  );
}

export function ChurchDashboardShell({
  children,
  tenantSlug,
  tenantName,
  tenantInitials,
  initialRole,
  initialBranchId,
}: ChurchDashboardShellProps) {
  let pathname = "";
  try {
    pathname = usePathname() || "";
  } catch {
    pathname = "";
  }

  // When viewing the dedicated login screen, render children directly without the operations sidebar and topbar
  if (pathname === "/login" || pathname.startsWith("/login")) {
    return <main className="min-h-screen bg-background">{children}</main>;
  }

  const [userSession, setUserSession] = useState<ChurchUserSession | null>(() => {
    if (initialRole) {
      return {
        email: initialRole === "CHURCH_HEAD" ? "head@grace.org.np" : "ktm.pastor@grace.org.np",
        name: initialRole === "CHURCH_HEAD" ? "Church Leadership" : "Branch Pastor",
        role: initialRole,
        assignedBranchId: initialBranchId || (initialRole === "CHURCH_HEAD" ? "ALL" : "br-ktm-central"),
        assignedBranchName: initialRole === "CHURCH_HEAD" ? "Consolidated Network" : "Kathmandu Central Hall",
      };
    }
    return null;
  });

  useEffect(() => {
    if (typeof window !== "undefined" && !initialRole) {
      const stored = getStoredSession();
      if (stored) {
        setUserSession(stored);
      }
    }
  }, [initialRole]);

  const handleLogout = async () => {
    clearStoredSession();
    try {
      await authClient.signOut();
    } catch (err) {
      console.warn("[Auth] signOut error:", err);
    }
    if (typeof document !== "undefined") {
      document.cookie =
        "better-auth.session_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    }
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
  };

  const [activeSlug, setActiveSlug] = useState<string | null>(() => tenantSlug || null);

  useEffect(() => {
    if (!tenantSlug && typeof window !== "undefined") {
      const slug = extractTenantSlug(window.location.hostname);
      if (slug) setActiveSlug(slug);
    }
  }, [tenantSlug]);

  const resolvedSlug = tenantSlug || activeSlug;
  const branchMeta = getBranchTenantMeta(resolvedSlug);
  const isDedicatedBranchDomain = Boolean(branchMeta && branchMeta.isBranch);

  const currentRole = userSession?.role || initialRole || "BRANCH_HEAD";
  const assignedBranchId = userSession?.assignedBranchId || "br-ktm-central";

  const currentTenantName =
    tenantName ||
    (branchMeta
      ? isDedicatedBranchDomain
        ? branchMeta.name
        : branchMeta.shortName
      : resolvedSlug
      ? formatTenantShortName(resolvedSlug)
      : "Grace Community");
  const currentTenantInitials =
    tenantInitials || (resolvedSlug ? getTenantInitials(resolvedSlug) : "CK");

  const effectiveAssignedBranchId =
    isDedicatedBranchDomain && branchMeta?.branchId
      ? branchMeta.branchId
      : assignedBranchId;
  const effectiveInitialBranchId =
    isDedicatedBranchDomain && branchMeta?.branchId
      ? branchMeta.branchId
      : initialBranchId;

  return (
    <BranchProvider
      initialRole={currentRole}
      initialBranchId={effectiveInitialBranchId}
      assignedBranchId={effectiveAssignedBranchId}
      tenantSlug={resolvedSlug || undefined}
    >
      <ChurchDashboardShellInner
        currentRole={currentRole}
        currentTenantName={currentTenantName}
        currentTenantInitials={currentTenantInitials}
        resolvedSlug={resolvedSlug}
        branchMeta={branchMeta}
        isDedicatedBranchDomain={isDedicatedBranchDomain}
        onLogout={handleLogout}
      >
        {children}
      </ChurchDashboardShellInner>
    </BranchProvider>
  );
}
