"use client";

import React, { useState, useEffect } from "react";
import { Card, Button, Badge, Modal, Input, Skeleton } from "@church-khata/ui";
import { mockMemberSession, requestRosterSwap } from "../../lib/mock-member-portal-data";
import { memberApiClient, isMockOrTest, shouldStartInLoadingState } from "../../lib/api-client";
import { Calendar, ArrowLeftRight, Clock, CheckCircle2 } from "lucide-react";

export default function MyDutyRosterPage() {
  const isMock = isMockOrTest();
  const [isLoading, setIsLoading] = useState(() => shouldStartInLoadingState());
  const [duties, setDuties] = useState(() => (isMock ? mockMemberSession.duties : []));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDutyId, setSelectedDutyId] = useState<string>("duty-501");
  const [targetVolunteer, setTargetVolunteer] = useState("Elder Silas Shrestha");
  const [reason, setReason] = useState("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    memberApiClient.roster
      .getMyDuties()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setDuties(data);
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

  const handleRequestSwap = (e: React.FormEvent) => {
    e.preventDefault();
    const res = requestRosterSwap(selectedDutyId, targetVolunteer, reason);
    memberApiClient.roster
      .requestDutySwap(selectedDutyId, targetVolunteer, reason)
      .catch(() => {});
    setDuties(
      duties.map((d) =>
        d.id === selectedDutyId
          ? {
              ...d,
              status: "SWAP_REQUESTED" as const,
              swapWithMemberName: targetVolunteer,
              swapReason: reason,
            }
          : d
      )
    );
    setSuccessMessage(res.message);
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          My Ministry Duties
        </h1>
        <p className="text-xs text-muted-foreground">
          Sunday Service Volunteer Roster & Peer Swaps
        </p>
      </div>

      {successMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="space-y-3">
        {isLoading ? (
          [1, 2, 3].map((i) => (
            <Card key={i} className="p-4 space-y-3 border border-border bg-card animate-pulse">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-36" />
            </Card>
          ))
        ) : duties.length === 0 ? (
          <Card className="p-8 text-center border-dashed border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
            <p className="text-xs text-muted-foreground">No ministry duties or volunteer shifts assigned yet.</p>
          </Card>
        ) : (
          duties.map((duty) => (
          <Card key={duty.id} className="p-4 space-y-3 border border-border bg-card shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                </div>
                <span className="font-semibold text-sm text-foreground">
                  {duty.role}
                </span>
              </div>
              <Badge variant={duty.status === "ASSIGNED" ? "default" : "warning"}>
                {duty.status.replace("_", " ")}
              </Badge>
            </div>

            <div className="text-xs text-muted-foreground space-y-1">
              <p>Gathering: <strong className="text-foreground">{duty.serviceName}</strong></p>
              <p>Date: <strong className="text-foreground">{duty.dateBs} BS</strong> ({duty.dateAd})</p>
            </div>

            <div className="pt-2 border-t border-border dark:border-[#1E202E]">
              {duty.status === "ASSIGNED" || (duty.status as string) === "CONFIRMED" ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full text-xs"
                  onClick={() => {
                    setSelectedDutyId(duty.id);
                    setIsModalOpen(true);
                  }}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 mr-1.5" />
                  Request Shift Swap with Volunteer
                </Button>
              ) : (
                <div className="flex items-center justify-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium py-1">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Swap Request Awaiting Leadership Approval</span>
                </div>
              )}
            </div>
          </Card>
        )))}
      </div>

      {/* Swap Request Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Request Roster Swap"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" onClick={() => setIsModalOpen(false)} className="text-xs">
              Cancel
            </Button>
            <Button variant="primary" onClick={handleRequestSwap} className="text-xs font-semibold">
              <ArrowLeftRight className="h-3.5 w-3.5 mr-1.5" />
              Send Swap Request
            </Button>
          </div>
        }
      >
        <form onSubmit={handleRequestSwap} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Select Volunteer Peer to Swap With
            </label>
            <select
              value={targetVolunteer}
              onChange={(e) => setTargetVolunteer(e.target.value)}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring dark:bg-[#12131A] dark:border-[#1E202E]"
            >
              <option value="Elder Silas Shrestha">Elder Silas Shrestha (Usher Team)</option>
              <option value="Brother Daniel Tamang">Brother Daniel Tamang (Usher Team)</option>
              <option value="Deacon Mark Gurung">Deacon Mark Gurung (Usher Team)</option>
            </select>
          </div>

          <Input
            label="Reason for Swap Request"
            placeholder="e.g. Family wedding / traveling out of valley"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
        </form>
      </Modal>
    </div>
  );
}
