"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Wallet,
  Users,
  ClipboardCheck,
  HeartHandshake,
  CheckSquare,
  Calendar,
  ArrowLeftRight,
  FileText,
  Settings,
  Music,
  BookOpen,
  Library,
  CalendarDays,
  Globe,
  LogOut,
} from "lucide-react";
import { ThemeToggle, Separator, cn } from "@church-khata/ui";
import { useBranchContext } from "../lib/branch-context";
import { authClient } from "../lib/auth-client";
import { clearStoredSession } from "../lib/auth-session";
import {
  extractTenantSlug,
  formatTenantShortName,
  getTenantInitials,
  getBranchTenantMeta,
  getTenantBranches,
} from "../lib/tenant-context";

export type ChurchUserRole = "CHURCH_HEAD" | "BRANCH_HEAD" | "TREASURER";

export interface ChurchSidebarProps {
  currentRole?: ChurchUserRole;
  onItemClick?: () => void;
  onLogout?: () => void;
  className?: string;
  isMobile?: boolean;
  activePath?: string;
  tenantName?: string;
  tenantInitials?: string;
  tenantSlug?: string;
  isDedicatedBranchDomain?: boolean;
}

export function getNavLinksForRole(role: ChurchUserRole = "BRANCH_HEAD") {
  if (role === "BRANCH_HEAD") {
    return [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      // Branch-scoped Smart Khata: records & views only the assigned branch's own cash book
      { href: "/finance", label: "Smart Khata", icon: Wallet },
      { href: "/members", label: "Members & Families", icon: Users },
      { href: "/attendance", label: "Attendance", icon: ClipboardCheck },
      { href: "/pastoral-care", label: "Pastoral Care", icon: HeartHandshake },
      { href: "/worship", label: "Worship & Songs", icon: Music },
      { href: "/sermons", label: "Sermons & Teaching", icon: BookOpen },
      { href: "/bible-studies", label: "Bible Studies", icon: Library },
      { href: "/activities", label: "Service Production", icon: Calendar },
      { href: "/transfers", label: "Relocations", icon: ArrowLeftRight },
      { href: "/calendar", label: "Ministry Calendar", icon: CalendarDays },
      { href: "/umbrella", label: "Umbrella Network", icon: Globe },
      { href: "/settings", label: "Settings", icon: Settings },
    ];
  }

  if (role === "TREASURER") {
    return [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/finance", label: "Smart Khata", icon: Wallet },
      { href: "/members", label: "Members & Donors", icon: Users },
      { href: "/approvals", label: "Approval Inbox", icon: CheckSquare },
      { href: "/monthly-pack", label: "Monthly Pack", icon: FileText },
      { href: "/umbrella", label: "Umbrella Network", icon: Globe },
      { href: "/settings", label: "Settings", icon: Settings },
    ];
  }

  // CHURCH_HEAD: Full leadership view
  return [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/finance", label: "Smart Khata", icon: Wallet },
    { href: "/members", label: "Members & Families", icon: Users },
    { href: "/attendance", label: "Attendance", icon: ClipboardCheck },
    { href: "/pastoral-care", label: "Pastoral Care", icon: HeartHandshake },
    { href: "/approvals", label: "Approval Inbox", icon: CheckSquare },
    { href: "/worship", label: "Worship & Songs", icon: Music },
    { href: "/sermons", label: "Sermons & Teaching", icon: BookOpen },
    { href: "/bible-studies", label: "Bible Studies", icon: Library },
    { href: "/activities", label: "Service Production", icon: Calendar },
    { href: "/transfers", label: "Relocations", icon: ArrowLeftRight },
    { href: "/monthly-pack", label: "Monthly Pack", icon: FileText },
    { href: "/calendar", label: "Ministry Calendar", icon: CalendarDays },
    { href: "/umbrella", label: "Umbrella Network", icon: Globe },
    { href: "/settings", label: "Settings", icon: Settings },
  ];
}

export const navLinks = getNavLinksForRole("CHURCH_HEAD");

export function ChurchSidebar({
  currentRole,
  onItemClick,
  onLogout,
  className,
  isMobile = false,
  activePath,
  tenantName,
  tenantInitials,
  tenantSlug,
  isDedicatedBranchDomain,
}: ChurchSidebarProps) {
  const branchCtx = useBranchContext();

  let navPath = activePath;
  try {
    const current = usePathname();
    if (!navPath && current) navPath = current;
  } catch {
    navPath = navPath || "/";
  }
  const pathname = navPath || "/";

  const [activeSlug, setActiveSlug] = React.useState<string | null>(() => tenantSlug || null);

  React.useEffect(() => {
    if (!tenantSlug && typeof window !== "undefined") {
      const slug = extractTenantSlug(window.location.hostname);
      if (slug) setActiveSlug(slug);
    }
  }, [tenantSlug]);

  const resolvedSlug = tenantSlug || activeSlug;
  const branchMeta = getBranchTenantMeta(resolvedSlug);
  const effectiveDedicatedBranchDomain =
    isDedicatedBranchDomain !== undefined
      ? isDedicatedBranchDomain
      : Boolean(branchMeta && branchMeta.isBranch);

  const effectiveRole: ChurchUserRole =
    currentRole ?? (branchCtx.isProvided ? branchCtx.currentRole : "BRANCH_HEAD");
  const effectiveBranchId = branchCtx.isProvided
    ? branchCtx.assignedBranchId
    : undefined;

  const churchName =
    tenantName || (resolvedSlug ? formatTenantShortName(resolvedSlug) : "Grace Community");
  const churchInitials =
    tenantInitials || (resolvedSlug ? getTenantInitials(resolvedSlug) : "CK");

  const effectiveLinks = getNavLinksForRole(effectiveRole);

  const roleInitial =
    effectiveRole === "CHURCH_HEAD" ? "CH" : effectiveRole === "TREASURER" ? "TR" : "BH";
  const roleTitle =
    effectiveRole === "CHURCH_HEAD"
      ? "Church Leadership"
      : effectiveRole === "TREASURER"
      ? "Church Treasurer"
      : "Branch Pastor";

  const assignedBranchName = branchCtx.isProvided
    ? (branchCtx.branches || []).find((b) => b.id === effectiveBranchId)?.name
    : undefined;

  const roleSubtitle =
    effectiveDedicatedBranchDomain && branchMeta
      ? branchMeta.name
      : effectiveRole === "CHURCH_HEAD"
      ? "Church Leadership"
      : assignedBranchName || "Assigned Branch";

  return (
    <div
      className={cn(
        "flex h-full w-full flex-col justify-between p-4 bg-card text-card-foreground select-none",
        className
      )}
    >
      {/* Top Section: Church Logo, Name & Branch Switcher */}
      <div className="flex flex-col gap-4">
        {!isMobile && (
          <Link
            href="/"
            className="flex items-center gap-3 px-1 py-1 group transition-opacity hover:opacity-90"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-sm font-bold text-zinc-100 shadow-sm dark:bg-zinc-100 dark:text-zinc-900">
              {churchInitials}
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 leading-none">
                {churchName}
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-500 dark:text-zinc-400 mt-1">
                Church Operations
              </span>
            </div>
          </Link>
        )}

        <Separator className="my-1 bg-border/60" />

        {/* Navigation Links */}
        <nav className="flex flex-col gap-1" aria-label="Operations Navigation">
          {effectiveLinks.map((link) => {
            const Icon = link.icon;
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : pathname === link.href || pathname.startsWith(`${link.href}/`);

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={onItemClick}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-zinc-100 text-zinc-900 font-semibold dark:bg-zinc-800 dark:text-zinc-100"
                    : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100/60 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800/60"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isActive
                      ? "text-zinc-900 dark:text-zinc-100"
                      : "text-zinc-500 dark:text-zinc-400"
                  )}
                />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: BS Date Pill, Theme Toggle, User Avatar */}
      <div className="flex flex-col gap-3 pt-4 border-t border-border/60">
        {/* BS Nepali Date Pill */}
        <div className="flex items-center justify-between rounded-lg border border-border bg-zinc-50/80 px-2.5 py-1.5 font-mono text-xs text-zinc-600 dark:bg-zinc-900/60 dark:text-zinc-400">
          <span>BS: 2083-08-05</span>
          <span className="text-zinc-300 dark:text-zinc-700">|</span>
          <span>FY: 2083/84</span>
        </div>

        {/* User Identity & Theme Toggle */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-zinc-100 shadow-sm dark:bg-zinc-100 dark:text-zinc-900">
              {roleInitial}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {roleTitle}
              </span>
              <span className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                {roleSubtitle}
              </span>
            </div>
          </div>
          <ThemeToggle />
        </div>

        {/* Sidebar Log Out Action */}
        <button
          type="button"
          onClick={async () => {
            clearStoredSession();
            if (onLogout) {
              onLogout();
              return;
            }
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
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-border/80 bg-background/50 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 dark:hover:bg-rose-950/20 dark:hover:border-rose-900/50 dark:hover:text-rose-400 py-1.5 px-3 text-xs font-medium text-muted-foreground transition-colors cursor-pointer"
          title="Sign out of Church Khata"
          aria-label="Sign out"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
