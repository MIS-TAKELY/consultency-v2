"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Input,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Modal,
} from "@church-khata/ui";
import {
  CheckSquare,
  ArrowLeftRight,
  Receipt,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  User,
  Calendar,
  Search,
} from "lucide-react";
import { apiClient, isMockEnabled, isMockOrTest } from "../../lib/api-client";

type ApprovalType = "EXPENSE" | "TRANSFER";

interface ApprovalItem {
  id: string;
  type: ApprovalType;
  title: string;
  requestedBy: string;
  date: string;
  amount?: number;
  details: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
}

const initialApprovals: ApprovalItem[] = [
  {
    id: "appr-1",
    type: "EXPENSE",
    title: "Chairs (Facilities)",
    requestedBy: "Alice Khadka",
    date: "Nov 15, 2026",
    amount: 15000,
    details: "NPR 15,000 to purchase 30 plastic stackable chairs for youth fellowship hall.",
    status: "PENDING",
  },
  {
    id: "appr-2",
    type: "TRANSFER",
    title: "Member transfer: Raj Shrestha to Branch B",
    requestedBy: "S. Branch Admin",
    date: "Nov 16, 2026",
    details: "Relocation to Lalitpur Branch with family clearance complete.",
    status: "PENDING",
  },
  {
    id: "appr-3",
    type: "EXPENSE",
    title: "Sanctuary Sound Board Replacement",
    requestedBy: "Deacon David",
    date: "Nov 19, 2026",
    amount: 45000,
    details: "16-channel digital mixer to replace lightning-damaged audio board.",
    status: "PENDING",
  },
];

export default function ApprovalsPage(props: {
  params?: any;
  searchParams?: { feedback?: string; [key: string]: any };
}) {
  const initialFeedback = props?.searchParams?.feedback;
  const [items, setItems] = useState<ApprovalItem[]>(() => (isMockOrTest() ? initialApprovals : []));
  const [filter, setFilter] = useState<"ALL" | "EXPENSE" | "TRANSFER">("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState<string | null>(initialFeedback || null);

  useEffect(() => {
    let mounted = true;
    apiClient.approvals
      .getPendingApprovals()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setItems(data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Approval confirmation modal state
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ApprovalItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const pendingItems = items.filter((i) => i.status === "PENDING");
  const expenseCount = pendingItems.filter((i) => i.type === "EXPENSE").length;
  const transferCount = pendingItems.filter((i) => i.type === "TRANSFER").length;

  const filteredItems = pendingItems.filter((item) => {
    if (filter === "EXPENSE" && item.type !== "EXPENSE") return false;
    if (filter === "TRANSFER" && item.type !== "TRANSFER") return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.requestedBy.toLowerCase().includes(q) ||
        item.details.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleApprove = () => {
    if (!selectedItem) return;
    apiClient.approvals
      .resolveApproval(selectedItem.id, {
        resolution: "APPROVED",
      })
      .catch(() => {});
    setItems((prev) =>
      prev.map((i) => (i.id === selectedItem.id ? { ...i, status: "APPROVED" } : i))
    );
    setFeedback(`Approved: ${selectedItem.title} - Authorization Recorded`);
    setConfirmModalOpen(false);
    setSelectedItem(null);
  };

  const handleReject = () => {
    if (!selectedItem) return;
    const reasonText = rejectReason ? ` (Reason: ${rejectReason})` : "";
    apiClient.approvals
      .resolveApproval(selectedItem.id, {
        resolution: "REJECTED",
        notes: rejectReason,
      })
      .catch(() => {});
    setItems((prev) =>
      prev.map((i) => (i.id === selectedItem.id ? { ...i, status: "REJECTED" } : i))
    );
    setFeedback(`Rejected: ${selectedItem.title}${reasonText}`);
    setRejectModalOpen(false);
    setSelectedItem(null);
    setRejectReason("");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Approval Inbox
            </h1>
            <Badge variant="outline" className="border-[#4F46E5]/30 text-[#4F46E5] font-semibold text-xs">
              Management Authorization
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Review and authorize pending high-value expenditures and cross-branch membership transfers.
          </p>
        </div>
      </div>

      {/* Action Feedback Alert */}
      {feedback && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/40 text-xs text-emerald-950 dark:text-emerald-200 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-800 hover:text-emerald-950 dark:text-emerald-300 p-1 font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pending Total
            </CardTitle>
            <div className="rounded-md bg-muted p-1.5 text-muted-foreground">
              <CheckSquare className="h-4 w-4 text-[#4F46E5]" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
              {pendingItems.length}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Requests awaiting senior authorization
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Expense Approvals
            </CardTitle>
            <div className="rounded-md bg-amber-50 dark:bg-amber-950 p-1.5 text-amber-600">
              <Receipt className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tracking-tight text-amber-600">
              {expenseCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Expenses exceeding NPR 10,000 threshold
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Transfer Clearances
            </CardTitle>
            <div className="rounded-md bg-indigo-50 dark:bg-indigo-950 p-1.5 text-[#4F46E5]">
              <ArrowLeftRight className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tracking-tight text-[#4F46E5]">
              {transferCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Congregants moving between branches
            </p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Approved This Month
            </CardTitle>
            <div className="rounded-md bg-emerald-50 dark:bg-emerald-950 p-1.5 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
              24
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Auditable governance records
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Inbox Card */}
      <Card className="border border-border bg-card shadow-sm">
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant={filter === "ALL" ? "default" : "outline"}
                onClick={() => setFilter("ALL")}
                className="h-8 text-xs"
              >
                All Approvals
              </Button>
              <Button
                size="sm"
                variant={filter === "EXPENSE" ? "default" : "outline"}
                onClick={() => setFilter("EXPENSE")}
                className="h-8 text-xs"
              >
                Expense Approvals
              </Button>
              <Button
                size="sm"
                variant={filter === "TRANSFER" ? "default" : "outline"}
                onClick={() => setFilter("TRANSFER")}
                className="h-8 text-xs"
              >
                Membership Transfers
              </Button>
            </div>

            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search approval request..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">Type</TableHead>
                  <TableHead>Item / Details</TableHead>
                  <TableHead>Requested By</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount / Value</TableHead>
                  <TableHead className="text-right w-[180px]">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-10 text-xs text-muted-foreground">
                      No items pending approval.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Badge
                          variant={item.type === "EXPENSE" ? "warning" : "secondary"}
                          className="text-[11px] font-semibold"
                        >
                          {item.type === "EXPENSE" ? "Expense" : "Transfer"}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        <div className="font-semibold text-sm text-foreground">
                          {item.title}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                          {item.details}
                        </p>
                      </TableCell>

                      <TableCell>
                        <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5" />
                          <span>{item.requestedBy}</span>
                        </div>
                      </TableCell>

                      <TableCell>
                        <span className="text-xs text-muted-foreground font-mono">
                          {item.date}
                        </span>
                      </TableCell>

                      <TableCell className="text-right">
                        {item.amount ? (
                          <span className="font-mono text-sm font-bold text-foreground">
                            NPR {item.amount.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">
                            Clearance
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            className="h-8 px-3 text-xs"
                            onClick={() => {
                              setSelectedItem(item);
                              setConfirmModalOpen(true);
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-8 px-3 text-xs"
                            onClick={() => {
                              setSelectedItem(item);
                              setRejectModalOpen(true);
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Approve Confirmation Modal */}
      <Modal
        isOpen={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title="Confirm Authorization"
      >
        <div className="space-y-4 py-2">
          <p className="text-sm text-muted-foreground">
            Are you sure you want to approve this request?
          </p>
          {selectedItem && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs space-y-1">
              <p className="font-semibold text-foreground">{selectedItem.title}</p>
              <p className="text-muted-foreground">Requested by: {selectedItem.requestedBy}</p>
              {selectedItem.amount && (
                <p className="font-mono font-bold text-foreground">
                  NPR {selectedItem.amount.toLocaleString()}
                </p>
              )}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setConfirmModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleApprove}>
              Confirm Approval
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Reject Request"
      >
        <div className="space-y-4 py-2">
          <p className="text-sm text-muted-foreground">
            Please enter a reason for rejecting this authorization request:
          </p>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Budget ceiling exceeded or additional quote required"
            className="w-full rounded-md border border-input bg-card p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReject}>
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

