"use client";

import React, { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@church-khata/ui";
import { AlertCircle, Layers, Plus, Power } from "lucide-react";
import {
  ACCOUNT_CLASS_LABELS,
  ACCOUNT_CLASS_ORDER,
  AccountClass,
  ChartAccount,
  financeApi,
} from "../lib/api-client";

const CLASS_HINTS: Record<AccountClass, string> = {
  ASSET: "What the church owns — cash, bank accounts, equipment, land.",
  LIABILITY: "What the church owes — loans, payables, deposits held.",
  EQUITY: "Brought-forward net worth and accumulated surplus.",
  INCOME: "Tithes, offerings, donations and other receipts.",
  EXPENSE: "Salaries, rent, programmes and other spending.",
};

export function ChartOfAccountsView({
  initialAccounts = [],
}: {
  initialAccounts?: ChartAccount[];
}) {
  const [accounts, setAccounts] = useState<ChartAccount[]>(initialAccounts);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [accountClass, setAccountClass] = useState<AccountClass>("EXPENSE");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (initialAccounts.length > 0) return;
    let cancelled = false;
    financeApi
      .getChartOfAccounts()
      .then((rows) => {
        if (!cancelled) setAccounts(rows);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialAccounts]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError("Give the account a name of at least 2 characters.");
      return;
    }
    setIsSaving(true);
    setError(null);
    const created = await financeApi.createChartAccount({
      name: name.trim(),
      accountClass,
      code: code.trim() || undefined,
      description: description.trim() || null,
    });
    setIsSaving(false);
    if (!created) {
      setError(
        "Could not save the account. Check that the code is unique for this church.",
      );
      return;
    }
    setAccounts((prev) => [...prev.filter((item) => item.id !== created.id), created]);
    setName("");
    setCode("");
    setDescription("");
    setShowForm(false);
  };

  const toggleActive = async (account: ChartAccount) => {
    const updated = await financeApi.updateChartAccount(account.id, {
      isActive: !account.isActive,
    });
    if (!updated) {
      setError("Could not update that account. Please try again.");
      return;
    }
    setAccounts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  };

  const groups = ACCOUNT_CLASS_ORDER.map((cls) => ({
    cls,
    label: ACCOUNT_CLASS_LABELS[cls],
    hint: CLASS_HINTS[cls],
    rows: accounts.filter((account) => account.accountClass === cls),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Chart of Accounts
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every account money can move through — cash, bank, loans, funds, income and
            spending. Opening balances and vouchers post against these accounts.
          </p>
        </div>
        <Button className="gap-2" onClick={() => setShowForm((open) => !open)}>
          <Plus className="h-4 w-4" />
          <span>{showForm ? "Close" : "Add account"}</span>
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <Card className="border border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base">New account</CardTitle>
            <CardDescription>
              Choose the class first — it decides which side of the ledger the account
              normally sits on and where it appears in the statements.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Account name"
                placeholder="e.g. Bank — NIC Asia Savings"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                disabled={isSaving}
              />
              <div>
                <label
                  htmlFor="account-class"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                >
                  Account class
                </label>
                <select
                  id="account-class"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-[#1E202E] dark:bg-[#12131A] dark:text-slate-100"
                  value={accountClass}
                  onChange={(event) =>
                    setAccountClass(event.target.value as AccountClass)
                  }
                  disabled={isSaving}
                >
                  {ACCOUNT_CLASS_ORDER.map((cls) => (
                    <option key={cls} value={cls}>
                      {ACCOUNT_CLASS_LABELS[cls]}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Code (optional)"
                placeholder="Leave blank to auto-generate"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                disabled={isSaving}
              />
              <Input
                label="Description (optional)"
                placeholder="What this account is used for"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={isSaving}
              />
              <div className="sm:col-span-2 flex justify-end">
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? "Saving…" : "Create account"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {accounts.length === 0 ? (
        <Card className="border border-border bg-card">
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Layers className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">No accounts yet</p>
            <p className="max-w-md text-xs text-muted-foreground">
              Add your cash box, bank account and loan first, then set the opening
              balances so the books start from a known position.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((group) => (
            <Card key={group.cls} className="border border-border bg-card">
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-sm">
                  <span>{group.label}</span>
                  <Badge variant="secondary" className="text-[11px]">
                    {group.rows.length}
                  </Badge>
                </CardTitle>
                <CardDescription className="text-xs">{group.hint}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {group.rows.length === 0 ? (
                  <p className="px-4 pb-4 text-xs text-muted-foreground">
                    No {group.label.toLowerCase()} accounts yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Account</TableHead>
                        <TableHead className="w-[110px]">Code</TableHead>
                        <TableHead className="w-[80px]">Side</TableHead>
                        <TableHead className="w-[110px] text-right">Status</TableHead>
                        <TableHead className="w-[110px] text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.rows.map((account) => (
                        <TableRow key={account.id} className={account.isActive ? "" : "opacity-60"}>
                          <TableCell>
                            <span className="block text-sm font-medium text-foreground">
                              {account.name}
                            </span>
                            {account.description && (
                              <span className="block text-xs text-muted-foreground">
                                {account.description}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs">{account.code}</TableCell>
                          <TableCell className="text-xs">{account.balanceType === "DEBIT" ? "Dr" : "Cr"}</TableCell>
                          <TableCell className="text-right">
                            <Badge
                              variant={account.isActive ? "success" : "neutral"}
                              className="text-[11px]"
                            >
                              {account.isActive ? "ACTIVE" : "INACTIVE"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              className="gap-1"
                              onClick={() => toggleActive(account)}
                              title={
                                account.isActive
                                  ? "Deactivate (history is kept)"
                                  : "Reactivate account"
                              }
                            >
                              <Power className="h-3 w-3" />
                              {account.isActive ? "Disable" : "Enable"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Codes and classes cannot be changed after creation because vouchers and opening
        balances already reference them. Deactivated accounts keep their history.
      </p>
    </div>
  );
}
