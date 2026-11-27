"use client";

import React, { useState } from "react";
import { Bell, CheckCircle2, Clock, AlertTriangle, X } from "lucide-react";
import { Button, Badge, cn } from "@church-khata/ui";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  type: "info" | "warning" | "success";
  unread: boolean;
}

export const initialNotifications: NotificationItem[] = [
  {
    id: "notif-1",
    title: "Expense Approval Required",
    message: "NPR 15,000 for Sound Equipment exceeds auto-approval threshold.",
    time: "10 mins ago",
    type: "warning",
    unread: true,
  },
  {
    id: "notif-2",
    title: "Pastoral Follow-up Overdue",
    message: "Rajendra Shrestha has had no pastoral touchpoint in 92 days.",
    time: "1 hour ago",
    type: "warning",
    unread: true,
  },
  {
    id: "notif-3",
    title: "Incoming Member Clearance",
    message: "Transfer clearance received for Sita Rai from Lalitpur branch.",
    time: "Yesterday",
    type: "info",
    unread: false,
  },
];

export function NotificationDropdown({ className }: { className?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const markAllRead = () => {
    setNotifications(notifications.map((n) => ({ ...n, unread: false })));
  };

  const dismiss = (id: string) => {
    setNotifications(notifications.filter((n) => n.id !== id));
  };

  return (
    <div className={cn("relative inline-block text-left", className)}>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        data-testid="notifications-bell"
        className="relative h-9 w-9 text-muted-foreground hover:text-foreground"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#4F46E5] px-1 text-[10px] font-bold text-white shadow">
            {unreadCount}
          </span>
        )}
      </Button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-xl border border-border bg-card p-0 shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">Notifications</span>
                {unreadCount > 0 && (
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-[#4F46E5]/30 text-[#4F46E5]">
                    {unreadCount} new
                  </Badge>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-xs text-[#4F46E5] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-border">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  No new notifications.
                </div>
              ) : (
                notifications.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "flex items-start gap-3 p-3.5 transition-colors hover:bg-muted/40",
                      item.unread && "bg-muted/20"
                    )}
                  >
                    <div className="mt-0.5 shrink-0">
                      {item.type === "warning" ? (
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                      ) : (
                        <Clock className="h-4 w-4 text-[#4F46E5]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {item.title}
                        </p>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {item.time}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {item.message}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => dismiss(item.id)}
                      className="text-muted-foreground hover:text-foreground shrink-0 p-0.5"
                      aria-label="Dismiss"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-border p-2 text-center">
              <span className="text-[11px] text-muted-foreground">
                In-app notifications enabled
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

