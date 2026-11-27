"use client";

import React, { useState, useEffect } from "react";
import {
  Drawer,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerContent,
  DrawerFooter,
  Button,
  Input,
  Badge,
  cn,
} from "@church-khata/ui";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  AlertTriangle,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Paperclip,
  CheckCircle2,
  Check,
  X,
  Gift,
} from "lucide-react";
import {
  FinancialCategory,
  getActiveCategories,
  saveCategory,
  subscribeCategories,
} from "../lib/category-store";

export type TransactionMode = "INCOME" | "EXPENSE" | "TRANSFER" | "INKIND";

export interface ExistingTransactionRecord {
  donor?: string;
  payee?: string;
  amount: number;
  date?: string;
  dateBs?: string;
  dateAd?: string;
}

export interface TransactionPayload {
  mode: TransactionMode;
  date: string;
  amount: number;
  category: string;
  fund: string;
  account: string;
  donor?: string;
  payee?: string;
  /** In-kind gifts only: what was given. Non-cash, so the amount stays 0. */
  itemDescription?: string;
  quantity?: number;
  unit?: string;
  estimatedValue?: number | null;
  notes?: string;
}

export interface UnifiedTransactionDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (data: TransactionPayload) => void;
  initialMode?: TransactionMode;
  initialAmount?: number;
  initialDonor?: string;
  existingTransactions?: ExistingTransactionRecord[];
}

const AVAILABLE_FUNDS = [
  "General Operating Fund",
  "Building Project Fund",
  "Missions & Outreach",
  "Youth Fellowship Fund",
  "Benevolence / Welfare Fund",
];

export function UnifiedTransactionDrawer({
  isOpen,
  onClose,
  onSuccess,
  initialMode = "INCOME",
  initialAmount = 0,
  initialDonor = "",
  existingTransactions,
}: UnifiedTransactionDrawerProps) {
  const [mode, setMode] = useState<TransactionMode>(initialMode);
  const [date, setDate] = useState("2026-11-21");
  const [branch] = useState("Kathmandu Central Hall");
  const [donor, setDonor] = useState(initialDonor);
  const [payee, setPayee] = useState("");
  const [amount, setAmount] = useState<number>(initialAmount);

  // Categories & Fund state
  const [categories, setCategories] = useState<FinancialCategory[]>(() =>
    getActiveCategories()
  );
  const [category, setCategory] = useState<string>("Sunday Service Offering");
  const [fund, setFund] = useState("General Operating Fund");

  // Inline custom category state
  const [isAddingCustomCategory, setIsAddingCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [account, setAccount] = useState("Main Cash Box");
  const [toAccount, setToAccount] = useState("Nabil Bank Operating A/C");
  const [notes, setNotes] = useState("");
  const [confirmedOverride, setConfirmedOverride] = useState(false);

  // In-kind (non-cash) gift state
  const [itemDescription, setItemDescription] = useState("");
  const [quantity, setQuantity] = useState<number>(1);
  const [unit, setUnit] = useState("");
  const [estimatedValue, setEstimatedValue] = useState<number | "">("");
  const [formError, setFormError] = useState<string | null>(null);

  // Split allocations state
  const [splits, setSplits] = useState<{ id: string; category: string; amount: number }[]>([]);
  const [showSplits, setShowSplits] = useState(false);

  // Progressive disclosure for double entry journal
  const [showJournal, setShowJournal] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Subscribe to category updates from Settings or on-the-fly additions
  useEffect(() => {
    setCategories(getActiveCategories());
    const unsubscribe = subscribeCategories(() => {
      setCategories(getActiveCategories());
    });
    return () => unsubscribe();
  }, []);

  // Update default category when mode switches
  const handleModeChange = (newMode: TransactionMode) => {
    setMode(newMode);
    setIsAddingCustomCategory(false);
    setCustomCategoryInput("");

    if (newMode === "INCOME") {
      const activeIncome = categories.filter((c) => c.type === "INCOME");
      const defaultIncome = activeIncome[0]?.name || "Sunday Service Offering";
      setCategory(defaultIncome);
      const matched = activeIncome.find((c) => c.name === defaultIncome);
      setFund(matched?.defaultFundName || "General Operating Fund");
    } else if (newMode === "EXPENSE") {
      const activeExpense = categories.filter((c) => c.type === "EXPENSE");
      const defaultExpense = activeExpense[0]?.name || "Facilities & Rent";
      setCategory(defaultExpense);
      const matched = activeExpense.find((c) => c.name === defaultExpense);
      setFund(matched?.defaultFundName || "General Operating Fund");
    }
  };

  const handleCategorySelect = (selectedName: string) => {
    if (selectedName === "__ADD_CUSTOM__") {
      setIsAddingCustomCategory(true);
      setCustomCategoryInput("");
      return;
    }
    setCategory(selectedName);
    const matched = categories.find((c) => c.name === selectedName);
    if (matched?.defaultFundName) {
      setFund(matched.defaultFundName);
    }
  };

  const handleAddCustomCategory = () => {
    const trimmed = customCategoryInput.trim();
    if (!trimmed) {
      setIsAddingCustomCategory(false);
      return;
    }

    const saved = saveCategory({
      name: trimmed,
      type: mode === "EXPENSE" ? "EXPENSE" : "INCOME",
      defaultFundName: fund,
      isActive: true,
    });

    setCategory(saved.name);
    setIsAddingCustomCategory(false);
    setCustomCategoryInput("");
  };

  // Duplicate detection check (cash movements only; in-kind gifts are not cash)
  const isDuplicate =
    mode === "INKIND"
      ? false
      : existingTransactions && existingTransactions.length > 0
        ? existingTransactions.some((t) => {
            const matchesAmount = t.amount === amount;
            const matchesDonor =
              donor && t.donor && t.donor.toLowerCase() === donor.toLowerCase();
            const matchesPayee =
              payee && t.payee && t.payee.toLowerCase() === payee.toLowerCase();
            return matchesAmount && (matchesDonor || matchesPayee);
          })
        : (donor.toLowerCase() === "john ram" ||
            payee.toLowerCase() === "sound world audio") &&
          amount === 1000;

  // Threshold check for Expense Approval (NPR 10,000 threshold per spec)
  const isHighExpense = mode === "EXPENSE" && amount > 10000;

  const handleAddSplit = () => {
    setShowSplits(true);
    setSplits([
      ...splits,
      {
        id: `split-${Date.now()}`,
        category: "Missions Fund",
        amount: Math.floor(amount / 2) || 500,
      },
    ]);
  };

  const handleRemoveSplit = (id: string) => {
    setSplits(splits.filter((s) => s.id !== id));
  };

  const handleSave = () => {
    if (isDuplicate && !confirmedOverride) return;

    if (mode === "INKIND") {
      if (!itemDescription.trim()) {
        setFormError("Describe what was given before saving this gift.");
        return;
      }
      if (!Number.isFinite(quantity) || quantity <= 0) {
        setFormError("Quantity must be greater than 0.");
        return;
      }
      if (estimatedValue !== "" && Number(estimatedValue) < 0) {
        setFormError("Estimated value cannot be negative.");
        return;
      }
      setFormError(null);
    }

    setSavedSuccess(true);
    setTimeout(() => {
      onSuccess?.({
        mode,
        date,
        // In-kind gifts never carry a cash amount.
        amount: mode === "INKIND" ? 0 : amount,
        donor,
        payee,
        category,
        fund,
        account,
        itemDescription:
          mode === "INKIND" ? itemDescription.trim() : undefined,
        quantity: mode === "INKIND" ? quantity : undefined,
        unit: mode === "INKIND" ? unit.trim() || undefined : undefined,
        estimatedValue:
          mode === "INKIND" && estimatedValue !== ""
            ? Number(estimatedValue)
            : null,
        notes: notes.trim() || undefined,
      });
      onClose();
      setSavedSuccess(false);
    }, 600);
  };

  const activeModeCategories = categories.filter((c) => c.type === mode);

  return (
    <Drawer isOpen={isOpen} onClose={onClose} size="lg">
      <DrawerHeader onClose={onClose}>
        <div>
          <DrawerTitle>Transaction Entry</DrawerTitle>
          <DrawerDescription>
            Unified voucher for recordings in {branch}
          </DrawerDescription>
        </div>
      </DrawerHeader>

      <DrawerContent>
        {/* Segmented Mode Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl bg-muted p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => handleModeChange("INCOME")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all min-h-[40px]",
              mode === "INCOME"
                ? "bg-card text-foreground shadow-sm font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
            <span>Income (Receipt)</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("EXPENSE")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all min-h-[40px]",
              mode === "EXPENSE"
                ? "bg-card text-foreground shadow-sm font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-rose-600" />
            <span>Expense (Payment)</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("TRANSFER")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all min-h-[40px]",
              mode === "TRANSFER"
                ? "bg-card text-foreground shadow-sm font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#4F46E5]" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("INKIND")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all min-h-[40px]",
              mode === "INKIND"
                ? "bg-card text-foreground shadow-sm font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Gift className="h-3.5 w-3.5 text-amber-600" />
            <span>In-kind Gift</span>
          </button>
        </div>

        {/* Duplicate Warning Alert */}
        {isDuplicate && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex flex-col gap-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Possible duplicate transaction detected</p>
                <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                  An identical record of रु {amount.toLocaleString()} exists for{" "}
                  {donor || payee || "this counterparty"}.
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2 mt-1 cursor-pointer font-medium text-foreground">
              <input
                type="checkbox"
                checked={confirmedOverride}
                onChange={(e) => setConfirmedOverride(e.target.checked)}
                className="rounded text-[#4F46E5] focus:ring-[#4F46E5]"
              />
              <span>Confirm &amp; Proceed anyway</span>
            </label>
          </div>
        )}

        {/* High Expense Approval Banner */}
        {isHighExpense && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/40 text-xs text-indigo-950 dark:text-indigo-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-[#4F46E5] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Approval Required</p>
              <p className="text-[11px] text-indigo-800 dark:text-indigo-300 mt-0.5">
                Expenses exceeding NPR 10,000 automatically route to the Church Head Approval Inbox upon save.
              </p>
            </div>
          </div>
        )}

        {/* Form Fields Grid */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Date</label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground">Branch (Current)</label>
              <Input value={branch} disabled className="mt-1 bg-muted/50 cursor-not-allowed" />
            </div>
          </div>

          {/* INCOME MODE */}
          {mode === "INCOME" && (
            <>
              <div>
                <label className="text-xs font-semibold text-foreground">Donor Name</label>
                <Input
                  placeholder="Search member name or 'Other/Anonymous'"
                  value={donor}
                  onChange={(e) => setDonor(e.target.value)}
                  className="mt-1"
                />
              </div>

              {/* Category and Fund Split */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">
                      Income Category
                    </label>
                    {!isAddingCustomCategory && (
                      <button
                        type="button"
                        onClick={() => setIsAddingCustomCategory(true)}
                        className="text-[11px] text-[#4F46E5] hover:underline flex items-center gap-0.5"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add New</span>
                      </button>
                    )}
                  </div>

                  {isAddingCustomCategory ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <Input
                        placeholder="Type new category..."
                        value={customCategoryInput}
                        onChange={(e) => setCustomCategoryInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomCategory();
                          } else if (e.key === "Escape") {
                            setIsAddingCustomCategory(false);
                          }
                        }}
                        autoFocus
                        className="h-9 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddCustomCategory}
                        className="h-9 px-2.5 shrink-0"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsAddingCustomCategory(false)}
                        className="h-9 px-2 text-muted-foreground hover:text-foreground shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <select
                      value={category}
                      onChange={(e) => handleCategorySelect(e.target.value)}
                      className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      {activeModeCategories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                      <option value="__ADD_CUSTOM__">+ Add Custom Category...</option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground">
                    Credit to Fund
                  </label>
                  <select
                    value={fund}
                    onChange={(e) => setFund(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {AVAILABLE_FUNDS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-foreground">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option>Cash</option>
                    <option>Bank Transfer / Fonepay</option>
                    <option>Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Receiving Account</label>
                  <select
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option>Main Cash Box</option>
                    <option>Nabil Bank Operating A/C</option>
                    <option>NIC Asia Reserve A/C</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Amount (NPR)</label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={amount || ""}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="mt-1 font-mono font-semibold"
                />
              </div>
            </>
          )}

          {/* EXPENSE MODE */}
          {mode === "EXPENSE" && (
            <>
              <div>
                <label className="text-xs font-semibold text-foreground">Payee / Vendor</label>
                <Input
                  placeholder="Enter vendor, merchant, or beneficiary name"
                  value={payee}
                  onChange={(e) => setPayee(e.target.value)}
                  className="mt-1"
                />
              </div>

              {/* Category and Fund Split */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">
                      Expense Category
                    </label>
                    {!isAddingCustomCategory && (
                      <button
                        type="button"
                        onClick={() => setIsAddingCustomCategory(true)}
                        className="text-[11px] text-[#4F46E5] hover:underline flex items-center gap-0.5"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add New</span>
                      </button>
                    )}
                  </div>

                  {isAddingCustomCategory ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <Input
                        placeholder="Type new category..."
                        value={customCategoryInput}
                        onChange={(e) => setCustomCategoryInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomCategory();
                          } else if (e.key === "Escape") {
                            setIsAddingCustomCategory(false);
                          }
                        }}
                        autoFocus
                        className="h-9 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAddCustomCategory}
                        className="h-9 px-2.5 shrink-0"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsAddingCustomCategory(false)}
                        className="h-9 px-2 text-muted-foreground hover:text-foreground shrink-0"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <select
                      value={category}
                      onChange={(e) => handleCategorySelect(e.target.value)}
                      className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      {activeModeCategories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                      <option value="__ADD_CUSTOM__">+ Add Custom Category...</option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground">
                    Debit from Fund
                  </label>
                  <select
                    value={fund}
                    onChange={(e) => setFund(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {AVAILABLE_FUNDS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-foreground">Disbursing Account</label>
                  <select
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option>Main Cash Box</option>
                    <option>Nabil Bank Operating A/C</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Amount (NPR)</label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={amount || ""}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="mt-1 font-mono font-semibold"
                  />
                </div>
              </div>
            </>
          )}

          {/* TRANSFER MODE */}
          {mode === "TRANSFER" && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-foreground">From Account</label>
                  <select
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option>Main Cash Box</option>
                    <option>Nabil Bank Operating A/C</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">To Account</label>
                  <select
                    value={toAccount}
                    onChange={(e) => setToAccount(e.target.value)}
                    className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option>Nabil Bank Operating A/C</option>
                    <option>NIC Asia Reserve A/C</option>
                    <option>Main Cash Box</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Transfer Amount (NPR)</label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={amount || ""}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="mt-1 font-mono font-semibold"
                />
              </div>
            </>
          )}

          {/* IN-KIND MODE: donated goods/services, never cash */}
          {mode === "INKIND" && (
            <>
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
                Non-cash gift. Chairs, chai, equipment or volunteer work are recorded
                with what was given and when. No cash or fund balance changes, and any
                estimated value is shown separately from money received.
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Donor Name</label>
                <Input
                  placeholder="Member name or 'Anonymous'"
                  value={donor}
                  onChange={(e) => setDonor(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">What was given?</label>
                <Input
                  placeholder="e.g. 10 plastic chairs for the fellowship hall"
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-foreground">Quantity</label>
                  <Input
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={quantity || ""}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Unit</label>
                  <Input
                    placeholder="chair, kg, hour"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">
                    Estimated value (NPR)
                  </label>
                  <Input
                    type="number"
                    placeholder="Optional"
                    value={estimatedValue}
                    onChange={(e) =>
                      setEstimatedValue(e.target.value === "" ? "" : Number(e.target.value))
                    }
                    className="mt-1 font-mono"
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Estimated value is informational only. It is never added to cash on hand.
              </p>
            </>
          )}

          {formError && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          )}

          {/* Notes and Receipt Attachment */}
          <div>
            <label className="text-xs font-semibold text-foreground">Notes / Purpose (Optional)</label>
            <Input
              placeholder="e.g. Mangsir week 3 Sunday offering collection"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              className="flex items-center gap-1.5 text-xs text-[#4F46E5] hover:underline"
            >
              <Paperclip className="h-3.5 w-3.5" />
              <span>Attach Receipt / Invoice</span>
            </button>

            {/* Split Allocation Trigger (cash movements only) */}
            {mode !== "INKIND" && (
              <button
                type="button"
                onClick={handleAddSplit}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Split Allocation</span>
              </button>
            )}
          </div>

          {/* Dynamic Split Lines */}
          {splits.length > 0 && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2.5">
              <span className="text-xs font-semibold text-foreground block">
                Split Allocations
              </span>
              {splits.map((split, idx) => (
                <div key={split.id} className="flex items-center gap-2">
                  <Input
                    value={split.category}
                    onChange={(e) => {
                      const updated = [...splits];
                      updated[idx].category = e.target.value;
                      setSplits(updated);
                    }}
                    placeholder="Category"
                    className="flex-1 text-xs h-8"
                  />
                  <Input
                    type="number"
                    value={split.amount}
                    onChange={(e) => {
                      const updated = [...splits];
                      updated[idx].amount = Number(e.target.value);
                      setSplits(updated);
                    }}
                    className="w-28 text-xs h-8 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSplit(split.id)}
                    className="text-muted-foreground hover:text-rose-600 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Progressive Disclosure: Double-Entry Journal Preview */}
          <div className="border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setShowJournal(!showJournal)}
              className="flex items-center justify-between w-full text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <span>Advanced: View Journal</span>
              {showJournal ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showJournal && (
              <div className="mt-2.5 rounded-lg border border-border bg-muted/20 p-3 font-mono text-[11px] space-y-1.5 text-muted-foreground">
                <div className="flex justify-between font-semibold text-foreground">
                  <span>Account</span>
                  <span>Debit / Credit</span>
                </div>
                {mode === "INCOME" && (
                  <>
                    <div className="flex justify-between">
                      <span>DR: 1010 - {account}</span>
                      <span className="text-emerald-600 font-bold">+NPR {amount || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>CR: 4010 - {category} ({fund})</span>
                      <span className="text-foreground font-bold">NPR {amount || 0}</span>
                    </div>
                  </>
                )}
                {mode === "EXPENSE" && (
                  <>
                    <div className="flex justify-between">
                      <span>DR: 5020 - {category} ({fund})</span>
                      <span className="text-rose-600 font-bold">NPR {amount || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>CR: 1010 - {account}</span>
                      <span className="text-foreground font-bold">-NPR {amount || 0}</span>
                    </div>
                  </>
                )}
                {mode === "TRANSFER" && (
                  <>
                    <div className="flex justify-between">
                      <span>DR: {toAccount}</span>
                      <span className="text-emerald-600 font-bold">+NPR {amount || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>CR: {account}</span>
                      <span className="text-rose-600 font-bold">-NPR {amount || 0}</span>
                    </div>
                  </>
                )}
                {mode === "INKIND" && (
                  <div className="flex justify-between">
                    <span>No cash journal entries</span>
                    <span className="text-amber-600 font-bold">Non-cash</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </DrawerContent>

      <DrawerFooter>
        <Button variant="outline" onClick={onClose} disabled={savedSuccess}>
          Cancel
        </Button>
        <Button
          onClick={handleSave}
          disabled={savedSuccess || (isDuplicate && !confirmedOverride)}
          className="min-w-[140px]"
        >
          {savedSuccess ? (
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              <span>Saved!</span>
            </span>
          ) : mode === "INCOME" ? (
            "Save Receipt"
          ) : mode === "EXPENSE" ? (
            "Save Expense"
          ) : mode === "INKIND" ? (
            "Save In-kind Gift"
          ) : (
            "Execute Transfer"
          )}
        </Button>
      </DrawerFooter>
    </Drawer>
  );
}
