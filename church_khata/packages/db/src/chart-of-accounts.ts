/**
 * The default chart of accounts every new church receives.
 *
 * The first three income ledgers are the ones giving funds point at, so their
 * codes must never change. Everything else is a starting point the church can
 * rename, deactivate or extend from Settings → Finance → Chart of accounts.
 */

export type AccountClass = "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE";
export type NormalBalance = "DEBIT" | "CREDIT";

export interface ChartAccountTemplate {
  code: string;
  name: string;
  accountClass: AccountClass;
  balanceType: NormalBalance;
  description?: string;
}

export const ACCOUNT_CLASS_ORDER: AccountClass[] = [
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "INCOME",
  "EXPENSE",
];

/** Group name + normal nature used to group accounts in the chart. */
export const ACCOUNT_CLASS_GROUPS: Record<
  AccountClass,
  { name: string; nature: NormalBalance; label: string }
> = {
  ASSET: { name: "Assets", nature: "DEBIT", label: "Assets" },
  LIABILITY: { name: "Liabilities", nature: "CREDIT", label: "Liabilities" },
  EQUITY: { name: "Equity & Net Assets", nature: "CREDIT", label: "Equity" },
  INCOME: { name: "Direct Church Income", nature: "CREDIT", label: "Income" },
  EXPENSE: { name: "Ministry Expenses", nature: "DEBIT", label: "Expenses" },
};

/** Assets and expenses grow on the debit side; everything else on the credit side. */
export function normalBalanceFor(accountClass: AccountClass): NormalBalance {
  return accountClass === "ASSET" || accountClass === "EXPENSE" ? "DEBIT" : "CREDIT";
}

export const DEFAULT_CHART_ACCOUNTS: ChartAccountTemplate[] = [
  { code: "LED-GEN-INC", name: "General Tithes & Offerings", accountClass: "INCOME", balanceType: "CREDIT", description: "Tithes and regular Sunday offerings" },
  { code: "LED-BLD-INC", name: "Building Fund Offerings", accountClass: "INCOME", balanceType: "CREDIT", description: "Offerings restricted to the building project" },
  { code: "LED-MIS-INC", name: "Missions & Outreach Offerings", accountClass: "INCOME", balanceType: "CREDIT", description: "Offerings restricted to missions and outreach" },

  { code: "AST-CASH", name: "Cash in Hand", accountClass: "ASSET", balanceType: "DEBIT" },
  { code: "AST-BANK", name: "Bank — Operating Account", accountClass: "ASSET", balanceType: "DEBIT" },
  { code: "AST-BANK-BLD", name: "Bank — Building Fund Account", accountClass: "ASSET", balanceType: "DEBIT" },
  { code: "AST-EQUIP", name: "Furniture & Equipment", accountClass: "ASSET", balanceType: "DEBIT" },
  { code: "AST-PROPERTY", name: "Land & Buildings", accountClass: "ASSET", balanceType: "DEBIT" },

  { code: "LIA-LOAN", name: "Bank / Church Loan", accountClass: "LIABILITY", balanceType: "CREDIT", description: "Outstanding principal of borrowed money" },
  { code: "LIA-DEPOSIT", name: "Security & Advance Deposits", accountClass: "LIABILITY", balanceType: "CREDIT" },
  { code: "LIA-SALARY", name: "Salary Payable", accountClass: "LIABILITY", balanceType: "CREDIT" },
  { code: "LIA-PAYABLE", name: "Trade & Ministry Payables", accountClass: "LIABILITY", balanceType: "CREDIT" },

  { code: "EQU-OPENING", name: "Opening Fund Balance", accountClass: "EQUITY", balanceType: "CREDIT", description: "Counterpart of the assets and liabilities a church starts with" },
  { code: "EQU-SURPLUS", name: "Accumulated Surplus / Deficit", accountClass: "EQUITY", balanceType: "CREDIT" },
  { code: "EQU-BLD-CORPUS", name: "Building Fund Corpus", accountClass: "EQUITY", balanceType: "CREDIT" },

  { code: "INC-DONATION", name: "Special Donations", accountClass: "INCOME", balanceType: "CREDIT" },
  { code: "INC-INTEREST", name: "Interest Income", accountClass: "INCOME", balanceType: "CREDIT" },
  { code: "INC-RENT", name: "Rental Income", accountClass: "INCOME", balanceType: "CREDIT" },

  { code: "EXP-SALARY", name: "Pastor & Staff Salary", accountClass: "EXPENSE", balanceType: "DEBIT" },
  { code: "EXP-RENT", name: "Rent", accountClass: "EXPENSE", balanceType: "DEBIT" },
  { code: "EXP-UTILITIES", name: "Utilities & Communications", accountClass: "EXPENSE", balanceType: "DEBIT" },
  { code: "EXP-PROGRAM", name: "Programs, Events & Outreach", accountClass: "EXPENSE", balanceType: "DEBIT" },
  { code: "EXP-TRAVEL", name: "Travel & Transport", accountClass: "EXPENSE", balanceType: "DEBIT" },
  { code: "EXP-REPAIR", name: "Repairs & Maintenance", accountClass: "EXPENSE", balanceType: "DEBIT" },
  { code: "EXP-INTEREST", name: "Loan Interest", accountClass: "EXPENSE", balanceType: "DEBIT" },
  { code: "EXP-ADMIN", name: "Administration & Printing", accountClass: "EXPENSE", balanceType: "DEBIT" },
  { code: "EXP-WELFARE", name: "Welfare & Charity", accountClass: "EXPENSE", balanceType: "DEBIT" },
];
