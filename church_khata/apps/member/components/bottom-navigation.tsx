"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Wallet, Calendar, Users, User } from "lucide-react";

export const BottomNavigation: React.FC = () => {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/giving", label: "Giving", icon: Wallet },
    { href: "/roster", label: "Duties", icon: Calendar },
    { href: "/family", label: "Family", icon: Users },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#E4E4E7] bg-white/95 pb-safe backdrop-blur dark:border-[#1E202E] dark:bg-[#12131A]/95">
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] rounded-xl px-2 py-1 transition-all ${
                isActive
                  ? "text-zinc-900 font-semibold bg-zinc-100 dark:bg-zinc-800/80 dark:text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-800/40"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="text-[10px] tracking-tight mt-1">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
