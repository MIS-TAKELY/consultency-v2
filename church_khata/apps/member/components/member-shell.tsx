"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@church-khata/ui";
import { BottomNavigation } from "./bottom-navigation";
import {
  extractTenantSlug,
  formatTenantShortName,
  getTenantInitials,
} from "../lib/tenant-context";

export interface MemberShellProps {
  children: React.ReactNode;
  tenantSlug?: string;
  tenantName?: string;
  tenantInitials?: string;
}

export function MemberShell({
  children,
  tenantSlug,
  tenantName,
  tenantInitials,
}: MemberShellProps) {
  let pathname = "";
  try {
    pathname = usePathname() || "";
  } catch {
    pathname = "";
  }

  const [activeSlug, setActiveSlug] = useState<string | null>(() => tenantSlug || null);

  useEffect(() => {
    if (!tenantSlug && typeof window !== "undefined") {
      const slug = extractTenantSlug(window.location.hostname);
      if (slug) setActiveSlug(slug);
    }
  }, [tenantSlug]);

  const resolvedSlug = tenantSlug || activeSlug;
  const currentTenantName =
    tenantName || (resolvedSlug ? formatTenantShortName(resolvedSlug) : "Grace Community");
  const currentTenantInitials =
    tenantInitials || (resolvedSlug ? getTenantInitials(resolvedSlug) : "CK");

  // On login screen, hide top header and bottom navigation
  if (pathname === "/login" || pathname.startsWith("/login")) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white border-x border-[#E4E4E7] shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
        <main className="flex-1 px-4 py-5 overflow-y-auto">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white border-x border-[#E4E4E7] shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
      {/* Mobile Top Header */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-[#E4E4E7] bg-white/95 px-4 backdrop-blur dark:border-[#1E202E] dark:bg-[#12131A]/95">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white font-bold text-xs tracking-tight dark:bg-white dark:text-zinc-900 shadow-sm">
            {currentTenantInitials}
          </span>
          <div className="flex flex-col">
            <span className="text-xs font-semibold tracking-tight text-foreground">
              {currentTenantName}
            </span>
            <span className="text-[10px] text-muted-foreground">
              Kathmandu Central &bull; Member
            </span>
          </div>
        </div>
        <ThemeToggle />
      </header>

      {/* Main App Content Body */}
      <main className="flex-1 px-4 py-5 pb-24 overflow-y-auto">
        {children}
      </main>

      {/* Bottom Fixed Navigation Bar */}
      <BottomNavigation />
    </div>
  );
}

