"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Button,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@church-khata/ui";
import {
  ArrowLeftRight,
  ArrowRight,
  FileCheck,
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Send,
  Plus,
} from "lucide-react";
import { TransferClearanceModal } from "../../components/transfer-clearance-modal";
import { apiClient, isMockEnabled, isMockOrTest } from "../../lib/api-client";

export default function MemberRelocationHubPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedTransfer, setSelectedTransfer] = useState<{
    id: string;
    memberName: string;
    currentBranch: string;
    destinationBranch: string;
  } | null>(null);

  const [transfers, setTransfers] = useState<any[]>(() => {
    if (isMockOrTest()) {
      return [
        {
          id: "tr-901",
          memberName: "Timothy Gurung",
          memberPhone: "+977-9860112233",
          sourceBranch: "Kathmandu Central Hall",
          destBranch: "Pokhara Lakeside Branch",
          status: "CLEARED_BY_SOURCE",
          requestDate: "2026-11-18",
          reason: "University higher studies in Pokhara",
        },
        {
          id: "tr-902",
          memberName: "Sister Maya Tamang",
          memberPhone: "+977-9812445566",
          sourceBranch: "Dharan Peace Fellowship",
          destBranch: "Kathmandu Central Hall",
          status: "REQUESTED",
          requestDate: "2026-11-19",
          reason: "Family job relocation to capital",
          hasOutstandingLiability: false,
        },
      ];
    }
    return [];
  });

  useEffect(() => {
    let mounted = true;
    apiClient.transfers
      .getTransfers()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setTransfers(data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const totalTransfers = transfers.length;
  const pendingCount = transfers.filter((t) => t.status === "REQUESTED").length;
  const clearedCount = transfers.filter((t) => t.status === "CLEARED_BY_SOURCE").length;
  const flaggedCount = transfers.filter((t) => t.hasOutstandingLiability).length;

  const filteredTransfers = transfers.filter((t) => {
    if (statusFilter === "ALL") return true;
    return t.status === statusFilter;
  });

  const handleOpenClearance = (t: any) => {
    setSelectedTransfer({
      id: t.id,
      memberName: t.memberName,
      currentBranch: t.sourceBranch,
      destinationBranch: t.destBranch,
    });
    setIsModalOpen(true);
  };

  const handleClearanceDone = (notes?: string, financialOk?: boolean) => {
    if (!selectedTransfer) return;
    apiClient.transfers
      .clearTransfer(selectedTransfer.id, {
        clearedByUserId: "current-user",
        financialCleared: financialOk !== undefined ? financialOk : true,
        pastoralClearanceNotes:
          notes || "Full pastoral endorsement and financial dues cleared",
      })
      .catch(() => {});

    setTransfers(
      transfers.map((t) =>
        t.id === selectedTransfer.id ? { ...t, status: "CLEARED_BY_SOURCE" } : t
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Member Relocation & Transfer Clearance Hub
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage outgoing clearances, verify pastoral attestations, and accept incoming members.
          </p>
        </div>

        <Button className="gap-2">
          <Send className="h-4 w-4" />
          <span>New Transfer Request</span>
        </Button>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Relocations
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <ArrowLeftRight className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {totalTransfers}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Active relocation workflow records
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pending Sign-Off
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {pendingCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Awaiting pastoral or financial review
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Cleared & Dispatched
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {clearedCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Cryptographically sealed certificates
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Flagged Liabilities
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
              {flaggedCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Pledges noted on clearance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Queue Card */}
      <Card className="border border-border bg-card">
        <CardHeader className="space-y-4 pb-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Active Transfer Requests Queue</CardTitle>
              <CardDescription className="text-xs">
                Filter by clearance status and issue authenticated transfer packets
              </CardDescription>
            </div>

            <Tabs
              value={statusFilter}
              onValueChange={setStatusFilter}
              className="w-full sm:w-auto"
            >
              <TabsList className="bg-muted p-1">
                <TabsTrigger value="ALL">All ({totalTransfers})</TabsTrigger>
                <TabsTrigger value="REQUESTED">Pending ({pendingCount})</TabsTrigger>
                <TabsTrigger value="CLEARED_BY_SOURCE">Cleared ({clearedCount})</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border bg-muted/40">
                <TableHead className="py-3 px-4 text-xs font-semibold">Member Details</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold">Relocation Route</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold">Reason for Move</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold text-center">Clearance Status</TableHead>
                <TableHead className="py-3 px-4 text-xs font-semibold text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTransfers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                    No relocation requests match the filter.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransfers.map((item) => (
                  <TableRow
                    key={item.id}
                    className="border-b border-border transition-colors hover:bg-muted/50"
                  >
                    <TableCell className="py-3 px-4">
                      <div>
                        <span className="font-semibold text-sm text-foreground block">
                          {item.memberName}
                        </span>
                        <span className="text-xs text-muted-foreground font-mono block">
                          {item.memberPhone}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="py-3 px-4">
                      <div className="text-xs text-foreground flex items-center gap-1.5 flex-wrap">
                        <span className="text-muted-foreground">{item.sourceBranch}</span>
                        <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />
                        <span className="font-semibold text-foreground">{item.destBranch}</span>
                      </div>
                    </TableCell>

                    <TableCell className="py-3 px-4">
                      <div>
                        <span className="text-xs text-muted-foreground italic block">
                          "{item.reason}"
                        </span>
                        {item.hasOutstandingLiability && (
                          <div className="flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>{item.liabilityNote}</span>
                          </div>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="py-3 px-4 text-center">
                      <Badge
                        variant={item.status === "CLEARED_BY_SOURCE" ? "success" : "warning"}
                      >
                        {item.status === "CLEARED_BY_SOURCE"
                          ? "Cleared & Dispatched"
                          : "Pending Sign-Off"}
                      </Badge>
                    </TableCell>

                    <TableCell className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {item.status === "REQUESTED" ? (
                          <Button
                            size="sm"
                            className="gap-1.5 text-xs h-8"
                            onClick={() => handleOpenClearance(item)}
                          >
                            <FileCheck className="h-3.5 w-3.5" />
                            <span>Issue Clearance</span>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5 text-xs h-8"
                            onClick={() => handleOpenClearance(item)}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>View Certificate</span>
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {selectedTransfer && (
        <TransferClearanceModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          memberId={selectedTransfer.id}
          memberName={selectedTransfer.memberName}
          currentBranch={selectedTransfer.currentBranch}
          destinationBranch={selectedTransfer.destinationBranch}
          onClearanceCompleted={handleClearanceDone}
        />
      )}
    </div>
  );
}
