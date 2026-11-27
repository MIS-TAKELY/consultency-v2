import React from "react";
import "@church-khata/ui/src/styles/tokens.css";
import { AdminNav } from "../components/admin-nav";

export const metadata = {
  title: "Church Khata — Super Admin Platform Console",
  description: "Multi-Tenant Church Management & Accounting SaaS Administration",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-white text-slate-900 antialiased dark:bg-[#090A0F] dark:text-[#F8FAFC]">
        <div className="flex min-h-screen flex-col">
          <AdminNav />
          <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            {children}
          </main>
          <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 dark:border-[#1E202E] dark:bg-[#090A0F] dark:text-slate-400">
            Church Khata Multi-Tenant Platform &copy; 2026. Confidential SaaS Administration.
          </footer>
        </div>
      </body>
    </html>
  );
}

