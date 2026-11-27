"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  ShieldCheck,
  Settings,
  AlertTriangle,
  LogOut,
} from "lucide-react";
import { ThemeToggle } from "@church-khata/ui";
import { authClient } from "../lib/auth-client";
import { adminApiClient } from "../lib/api-client";

export const AdminNav: React.FC = () => {
  const pathname = usePathname();
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  useEffect(() => {
    let mounted = true;
    adminApiClient.settings
      .getSettings()
      .then((data) => {
        if (mounted && data) {
          setMaintenanceMode(Boolean(data.maintenanceMode));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/tenants", label: "Tenant Churches", icon: Building2 },
    { href: "/subscriptions", label: "Plans & Billing", icon: CreditCard },
    { href: "/audit-logs", label: "Security & Audits", icon: ShieldCheck },
    { href: "/settings", label: "System Settings", icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur dark:border-[#1E202E] dark:bg-[#090A0F]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-slate-900 dark:text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white font-extrabold text-sm shadow-sm">
              CK
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight text-foreground">Church Khata</span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#4F46E5] dark:text-[#818CF8]">
                Super Admin
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Super Admin Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-indigo-50 text-[#4F46E5] dark:bg-indigo-950/40 dark:text-[#818CF8] font-bold"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-[#12131A] dark:hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {maintenanceMode ? (
            <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500 animate-pulse" />
              <span>Maintenance Mode</span>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Platform Operational</span>
            </div>
          )}
          <ThemeToggle />
          <div className="flex items-center gap-2 border-l border-slate-200 pl-3 dark:border-[#1E202E]">
            <div className="h-8 w-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs dark:bg-slate-100 dark:text-slate-900">
              SA
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await authClient.signOut();
                } catch (err) {
                  console.warn("[Auth] signOut error:", err);
                }
                if (typeof document !== "undefined") {
                  document.cookie =
                    "better-auth.session_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT";
                  document.cookie =
                    "better-auth.session_tenant=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT";
                }
                if (typeof window !== "undefined") {
                  window.location.href = "/login";
                }
              }}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 dark:border-[#1E202E] dark:bg-[#12131A] dark:text-slate-300 dark:hover:bg-rose-950/20 dark:hover:border-rose-900/50 dark:hover:text-rose-400 transition-colors cursor-pointer"
              title="Sign out of Super Admin console"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
