import {
  ChurchFund,
  SmartTransaction,
  mockFunds,
  mockTransactions,
  verifyOfferingCounters as mockVerifyOfferingCounters,
} from "./mock-finance-data";
import {
  ChurchMember,
  DutyRosterItem,
  FamilyRelationView,
  mockMembers,
  mockFamilies,
  mockRelationships,
  getMemberFamilyTree as mockGetMemberFamilyTree,
  processTransferClearance as mockProcessTransferClearance,
  mockDutyRosters,
} from "./mock-members-data";
import { extractTenantSlug, SEEDED_SACHIN_FUNDS } from "./tenant-context";

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    return ""; // Rely on Next.js rewrite /api/v1/:path* -> NestJS :4005
  }
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (!raw || raw === "undefined" || raw === "null") {
    return "http://localhost:4005";
  }
  return raw.replace(/\/+$/, "");
}

export const API_BASE_URL = getApiBaseUrl();

export function isMockEnabled(): boolean {
  if (typeof process !== "undefined" && process.env.NEXT_PUBLIC_USE_MOCK === "true") {
    return true;
  }
  return false;
}

export function isMockOrTest(): boolean {
  if (isMockEnabled()) return true;
  if (typeof window === "undefined" && typeof process !== "undefined" && process.env.NODE_ENV === "test") {
    return true;
  }
  return false;
}

export function shouldStartInLoadingState(): boolean {
  return !isMockEnabled() && (typeof process === "undefined" || process.env.NODE_ENV !== "test");
}

let activeBranchHeaderId: string | null = null;

export function setApiActiveBranchId(branchId: string | null | undefined): void {
  if (!branchId || branchId === "ALL" || branchId === "default-branch") {
    activeBranchHeaderId = null;
    return;
  }
  activeBranchHeaderId = branchId;
}

export function getApiActiveBranchId(): string | null {
  return activeBranchHeaderId;
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  fallbackData?: T
): Promise<T> {
  if (isMockEnabled()) {
    return fallbackData as T;
  }

  // Defensively strip redundant /api/v1 prefix if provided in endpoint
  const cleanEndpoint = endpoint.replace(/^\/?api\/v1\/?/, "/");
  const normalizedEndpoint = cleanEndpoint.startsWith("/") ? cleanEndpoint : `/${cleanEndpoint}`;
  const url = `${getApiBaseUrl()}/api/v1${normalizedEndpoint}`;

  try {
    const headers = new Headers(options.headers || {});
    if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    const hostSlug =
      typeof window !== "undefined" ? extractTenantSlug(window.location.hostname) : null;
    const activeTenant = hostSlug || process.env.NEXT_PUBLIC_TENANT_ID || "default-tenant";

    if (!headers.has("x-tenant-id")) {
      headers.set("x-tenant-id", activeTenant);
    }
    if (hostSlug && !headers.has("x-tenant-slug")) {
      headers.set("x-tenant-slug", hostSlug);
    }
    if (!headers.has("x-branch-id")) {
      headers.set(
        "x-branch-id",
        activeBranchHeaderId || process.env.NEXT_PUBLIC_BRANCH_ID || "default-branch"
      );
    }

    const res = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
    });

    if (!res.ok) {
      let errMsg = `API Error: ${res.status} ${res.statusText}`;
      try {
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const errBody = await res.json();
          if (errBody && errBody.message) {
            errMsg = Array.isArray(errBody.message)
              ? errBody.message.join(", ")
              : String(errBody.message);
          } else if (errBody && errBody.error) {
            errMsg = String(errBody.error);
          }
        } else {
          const text = await res.text();
          if (text && text.trim()) {
            try {
              const parsed = JSON.parse(text);
              if (parsed?.message) {
                errMsg = Array.isArray(parsed.message)
                  ? parsed.message.join(", ")
                  : String(parsed.message);
              } else if (parsed?.error) {
                errMsg = String(parsed.error);
              }
            } catch {
              errMsg = text;
            }
          }
        }
      } catch {
        // Keep default status error message
      }

      if (isMockEnabled() && fallbackData !== undefined) {
        console.warn(`[api-client] ${url} returned ${res.status}. Falling back to mock dataset.`);
        return fallbackData;
      }
      if (typeof process !== "undefined" && process.env.NODE_ENV === "test" && fallbackData !== undefined) {
        return fallbackData;
      }
      throw new Error(errMsg);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (isMockEnabled() && fallbackData !== undefined) {
      console.warn(`[api-client] Network error calling ${url}. Falling back to mock dataset.`, err);
      return fallbackData;
    }
    if (typeof process !== "undefined" && process.env.NODE_ENV === "test" && fallbackData !== undefined) {
      return fallbackData;
    }
    throw err;
  }
}

// ----------------------------------------------------------------------
// Normalization Helpers (Backend DTO -> Frontend UI Models)
// ----------------------------------------------------------------------

export function normalizeMember(raw: any): ChurchMember {
  if (!raw) return mockMembers[0];
  const nameParts = (raw.fullName || "").trim().split(" ");
  const firstName = raw.firstName || nameParts[0] || "Member";
  const lastName = raw.lastName || nameParts.slice(1).join(" ") || "";
  const fullName = raw.fullName || `${firstName} ${lastName}`.trim();
  const householdName =
    raw.householdName ||
    raw.family?.name ||
    raw.familyName ||
    (raw.familyId ? `${lastName || firstName} Family Household` : `${lastName || firstName} Household`);
  const isHeadOfHousehold =
    raw.isHeadOfHousehold !== undefined
      ? Boolean(raw.isHeadOfHousehold)
      : raw.familyRole === "HEAD" || false;

  return {
    id: raw.id || `mem-${Date.now()}`,
    memberCode: raw.memberCode || `MEM-${raw.id || "001"}`,
    firstName,
    lastName,
    fullName,
    phone: raw.phone || "",
    email: raw.email || "",
    gender: raw.gender === "FEMALE" ? "FEMALE" : raw.gender === "OTHER" ? "OTHER" : "MALE",
    dateOfBirth: raw.dateOfBirth || raw.dob || "1985-05-15",
    baptismDate: raw.baptismDate || undefined,
    baptismStatus: raw.baptismStatus !== undefined ? Boolean(raw.baptismStatus) : Boolean(raw.baptismDate),
    maritalStatus: raw.maritalStatus || undefined,
    profession: raw.profession || undefined,
    address: raw.address || undefined,
    familyId: raw.familyId || undefined,
    familyRole: raw.familyRole || (isHeadOfHousehold ? "HEAD" : undefined),
    householdName,
    isHeadOfHousehold,
    membershipStatus: (raw.membershipStatus || raw.memberStatus || "ACTIVE") as any,
    branchId: raw.branchId || "br-ktm-central",
    branchName: raw.branchName || "Kathmandu Central Hall",
    currentLocationBadge: raw.currentLocationBadge || undefined,
    ytdGiving: typeof raw.ytdGiving === "number" ? raw.ytdGiving : 0,
  };
}

export function normalizeTransaction(raw: any): SmartTransaction {
  const typeMap: Record<string, "INCOME" | "EXPENSE" | "TRANSFER"> = {
    RECEIPT: "INCOME",
    PAYMENT: "EXPENSE",
    CONTRA: "TRANSFER",
    JOURNAL: "TRANSFER",
    INCOME: "INCOME",
    EXPENSE: "EXPENSE",
    TRANSFER: "TRANSFER",
  };
  return {
    id: raw.id || `v-${Date.now()}`,
    type: typeMap[raw.type] || "INCOME",
    fundId: raw.fundId || "fund-gen",
    fundName:
      raw.fundName ||
      (raw.fundId === "fund-bld"
        ? "Building Project Fund"
        : raw.fundId === "fund-mis"
        ? "Missions & Outreach"
        : "General Operating Fund"),
    category: raw.category || raw.narration || raw.reference || "General Transaction",
    amount: typeof raw.amount === "number" ? raw.amount : parseFloat(raw.totalAmount || "0") || 0,
    dateAd: raw.dateAd || raw.date || new Date().toISOString().split("T")[0],
    dateBs: raw.dateBs || "2083-08-05",
    fiscalYearBs: raw.fiscalYearBs || "2083/84",
    monthBs: typeof raw.monthBs === "number" ? raw.monthBs : 8,
    recordedBy: raw.recordedBy || "Finance Officer",
    verifiedBy: raw.verifiedBy || null,
    status:
      raw.status === "POSTED" || raw.status === "VERIFIED"
        ? "VERIFIED"
        : "DRAFT_PENDING_VERIFICATION",
    notes: raw.notes || raw.narration || undefined,
  };
}

export function normalizeTransfer(raw: any) {
  const statusMap: Record<string, string> = {
    PENDING_CLEARANCE: "REQUESTED",
    REQUESTED: "REQUESTED",
    CLEARED: "CLEARED_BY_SOURCE",
    CLEARED_BY_SOURCE: "CLEARED_BY_SOURCE",
    OUTSTANDING_PLEDGE_NOTED: "REQUESTED",
    COMPLETED: "CLEARED_BY_SOURCE",
    ACCEPTED: "CLEARED_BY_SOURCE",
  };

  return {
    id: raw.id,
    memberName: raw.memberName || "Church Member",
    memberPhone: raw.memberPhone || "+977-9841000000",
    sourceBranch:
      raw.sourceBranch ||
      (raw.sourceBranchId === "br-ktm-central" ? "Kathmandu Central Hall" : "Kathmandu Central Hall"),
    destBranch:
      raw.destBranch ||
      raw.targetChurchName ||
      (raw.targetBranchId === "br-pok-lake" ? "Pokhara Lakeside Branch" : "Pokhara Lakeside Branch"),
    status: statusMap[raw.status] || "REQUESTED",
    requestDate:
      raw.requestDate ||
      (raw.createdAt ? new Date(raw.createdAt).toISOString().split("T")[0] : "2026-11-21"),
    reason: raw.reason || "Relocation",
    hasOutstandingLiability:
      raw.hasOutstandingLiability !== undefined
        ? raw.hasOutstandingLiability
        : raw.financialCleared !== undefined
        ? !raw.financialCleared
        : false,
    liabilityNote: raw.liabilityNote || raw.outstandingLiabilityNote || undefined,
  };
}

export function normalizePastoralCase(raw: any) {
  const categoryMap: Record<string, string> = {
    HOSPITAL: "Visitation",
    VISITATION: "Visitation",
    COUNSELING: "Counseling",
    BEREAVEMENT: "Bereavement",
    PRAYER: "Prayer Request",
    PRAYER_REQUEST: "Prayer Request",
  };
  const statusMap: Record<string, string> = {
    OPEN: "Open",
    IN_PROGRESS: "In Progress",
    FOLLOW_UP_NEEDED: "Overdue",
    OVERDUE: "Overdue",
    RESOLVED: "Resolved",
  };
  const priorityMap: Record<string, string> = {
    LOW: "Low",
    MEDIUM: "Normal",
    NORMAL: "Normal",
    HIGH: "High",
    URGENT: "Urgent",
  };

  return {
    id: raw.id,
    memberName: raw.memberName || raw.title?.replace("Hospital Visitation - ", "") || "Church Member",
    category: categoryMap[raw.category?.toUpperCase?.()] || raw.category || "Visitation",
    status: statusMap[raw.status?.toUpperCase?.()] || raw.status || "Open",
    priority: priorityMap[raw.priority?.toUpperCase?.()] || raw.priority || "Normal",
    assignedTo: raw.assignedTo || "Pastor Anand",
    lastContactDays:
      typeof raw.lastContactDays === "number"
        ? raw.lastContactDays
        : typeof raw.overdueDays === "number"
        ? raw.overdueDays
        : 0,
    lastContactText: raw.lastContactText || (raw.overdueDays ? `${raw.overdueDays} days ago` : "Today"),
    notes: raw.notes || raw.confidentialNotes || "",
    branchId: raw.branchId || undefined,
  };
}

export function normalizeDutyRoster(raw: any): DutyRosterItem {
  const roleDisplay: Record<string, string> = {
    PREACHER: "PREACHER",
    WORSHIP_LEADER: "WORSHIP_LEADER",
    MUSICIAN: "MUSICIAN",
    USHER: "USHER",
    AV_MEDIA: "AV_MEDIA",
    WELCOME: "WELCOME",
  };

  return {
    id: raw.id,
    serviceDateAd: raw.serviceDateAd || raw.serviceDate || "2026-11-28",
    serviceDateBs: raw.serviceDateBs || "2083-08-13",
    serviceName: raw.serviceName || "Saturday Main Worship Gathering",
    role: (roleDisplay[raw.role || raw.roleName] || "USHER") as any,
    assignedMemberName: raw.assignedMemberName || "Church Volunteer",
    status: raw.status || "CONFIRMED",
    swapWithMemberName: raw.swapWithMemberName || undefined,
    swapReason: raw.swapReason || undefined,
  };
}

export function normalizeApproval(raw: any) {
  return {
    id: raw.id,
    type: raw.type || "EXPENSE",
    title: raw.title || "Pending Approval Item",
    requestedBy: raw.requestedBy || raw.requestedByName || "Staff Member",
    date: raw.date || raw.actionDateBs || "Nov 20, 2026",
    amount: raw.amount,
    details: raw.details || raw.resolutionNotes || `Authorization request for ${raw.title}.`,
    status: raw.status || "PENDING",
  };
}

// ----------------------------------------------------------------------
// Church Finance API
// ----------------------------------------------------------------------
export interface LedgerOption {
  id: string;
  name: string;
  code: string;
  balanceType: "DEBIT" | "CREDIT";
}

export const ACCOUNT_CLASS_ORDER = [
  "ASSET",
  "LIABILITY",
  "EQUITY",
  "INCOME",
  "EXPENSE",
] as const;

export type AccountClass = (typeof ACCOUNT_CLASS_ORDER)[number];

export const ACCOUNT_CLASS_LABELS: Record<AccountClass, string> = {
  ASSET: "Assets",
  LIABILITY: "Liabilities",
  EQUITY: "Equity & Net Assets",
  INCOME: "Income",
  EXPENSE: "Expenses",
};

export interface ChartAccount {
  id: string;
  name: string;
  code: string;
  accountClass: AccountClass;
  balanceType: "DEBIT" | "CREDIT";
  isActive: boolean;
  description: string | null;
  groupName: string;
  fundId: string | null;
}

export const MOCK_CHART_ACCOUNTS: ChartAccount[] = [
  { id: "l-cash", name: "Cash in Hand", code: "AST-CASH", accountClass: "ASSET", balanceType: "DEBIT", isActive: true, description: null, groupName: "Assets", fundId: null },
  { id: "l-bank", name: "Bank — Operating Account", code: "AST-BANK", accountClass: "ASSET", balanceType: "DEBIT", isActive: true, description: null, groupName: "Assets", fundId: null },
  { id: "l-opening-fund", name: "Opening Fund Balance", code: "EQU-OPENING", accountClass: "EQUITY", balanceType: "CREDIT", isActive: true, description: null, groupName: "Equity & Net Assets", fundId: null },
  { id: "l-gen-income", name: "General Tithes & Offerings", code: "LED-GEN-INC", accountClass: "INCOME", balanceType: "CREDIT", isActive: true, description: null, groupName: "Direct Church Income", fundId: "fund-gen" },
  { id: "l-loan", name: "Bank / Church Loan", code: "LIA-LOAN", accountClass: "LIABILITY", balanceType: "CREDIT", isActive: true, description: null, groupName: "Liabilities", fundId: null },
  { id: "l-salary-exp", name: "Pastor & Staff Salary", code: "EXP-SALARY", accountClass: "EXPENSE", balanceType: "DEBIT", isActive: true, description: null, groupName: "Ministry Expenses", fundId: null },
];

function mapChartAccount(raw: any): ChartAccount {
  const accountClass = (ACCOUNT_CLASS_ORDER as readonly string[]).includes(
    String(raw?.accountClass || raw?.accountType || ""),
  )
    ? (String(raw.accountClass || raw.accountType) as AccountClass)
    : ("INCOME" as AccountClass);
  return {
    id: String(raw?.id),
    name: String(raw?.name || raw?.code || "Account"),
    code: String(raw?.code || ""),
    accountClass,
    balanceType: raw?.balanceType === "DEBIT" ? "DEBIT" : "CREDIT",
    isActive: raw?.isActive !== false,
    description: raw?.description ?? null,
    groupName: String(raw?.groupName || ACCOUNT_CLASS_LABELS[accountClass]),
    fundId: raw?.fundId ?? null,
  };
}

export interface OpeningBalanceSetup {
  configured: boolean;
  fiscalYearLabel: string | null;
  startDate: string | null;
  endDate: string | null;
  currency: string | null;
  status: string | null;
  totalDebit: number;
  totalCredit: number;
  postedAt: string | null;
  lines: Array<{
    ledgerId: string;
    ledgerCode: string | null;
    ledgerName: string | null;
    amount: number;
    balanceType: "DEBIT" | "CREDIT";
    note: string | null;
  }>;
}

export interface HistoricalGivingMember {
  id: string;
  fullName: string;
  branchId?: string | null;
}

export interface HistoricalGivingRow {
  index: number;
  status: "VALID" | "ERROR" | "DUPLICATE";
  errors: string[];
  memberId: string | null;
  memberName: string | null;
  givingType: string;
  entryMode: "DATED" | "SUMMARY";
  amount: number;
  currency: string;
  contributedOn: string;
  periodLabel: string | null;
  note: string | null;
}

export interface HistoricalGivingPreview {
  rows: HistoricalGivingRow[];
  totals: {
    rows: number;
    valid: number;
    errors: number;
    duplicates: number;
    totalAmount: number;
  };
}

export const GIVING_TYPES = [
  "TITHE",
  "OFFERING",
  "DONATION",
  "PLEDGE",
  "SPECIAL",
  "OTHER",
] as const;

export const DEFAULT_CHART_OF_ACCOUNTS: LedgerOption[] = [
  { id: "l-cash", name: "Cash on Hand", code: "1010", balanceType: "DEBIT" },
  { id: "l-bank", name: "Church Bank Account", code: "1020", balanceType: "DEBIT" },
  { id: "l-equipment", name: "Furniture & Equipment", code: "1510", balanceType: "DEBIT" },
  { id: "l-opening-fund", name: "Opening Fund Balance", code: "3010", balanceType: "CREDIT" },
];

const EMPTY_OPENING_SETUP: OpeningBalanceSetup = {
  configured: false,
  fiscalYearLabel: null,
  startDate: null,
  endDate: null,
  currency: null,
  status: null,
  totalDebit: 0,
  totalCredit: 0,
  postedAt: null,
  lines: [],
};

export const financeApi = {
  async getHistoricalGivingMembers(): Promise<HistoricalGivingMember[]> {
    try {
      const raw = await apiFetch<any[]>(
        "/finance/historical-giving/members",
        { method: "GET" },
        [],
      );
      if (!Array.isArray(raw)) return [];
      return raw.map((row) => ({
        id: String(row.id),
        fullName: String(row.fullName || row.name || "Member"),
        branchId: row.branchId ?? null,
      }));
    } catch {
      return [];
    }
  },

  async previewHistoricalGiving(payload: {
    asOfDate: string;
    rows: Array<{
      memberId?: string;
      memberName?: string;
      givingType: string;
      entryMode: "DATED" | "SUMMARY";
      amount: number;
      contributedOn?: string;
      periodLabel?: string | null;
      note?: string | null;
    }>;
  }): Promise<HistoricalGivingPreview> {
    return await apiFetch<HistoricalGivingPreview>(
      "/finance/historical-giving/preview",
      { method: "POST", body: JSON.stringify(payload) },
      {
        rows: payload.rows.map((row, index) => ({
          index,
          status: "VALID" as const,
          errors: [],
          memberId: row.memberId ?? null,
          memberName: row.memberName ?? null,
          givingType: row.givingType,
          entryMode: row.entryMode,
          amount: row.amount,
          currency: "NPR",
          contributedOn: row.contributedOn || payload.asOfDate,
          periodLabel: row.periodLabel ?? null,
          note: row.note ?? null,
        })),
        totals: {
          rows: payload.rows.length,
          valid: payload.rows.length,
          errors: 0,
          duplicates: 0,
          totalAmount: payload.rows.reduce((sum, row) => sum + row.amount, 0),
        },
      },
    );
  },

  async importHistoricalGiving(payload: {
    label: string;
    asOfDate: string;
    notes?: string | null;
    rows: Array<{
      memberId?: string;
      memberName?: string;
      givingType: string;
      entryMode: "DATED" | "SUMMARY";
      amount: number;
      contributedOn?: string;
      periodLabel?: string | null;
      note?: string | null;
    }>;
  }) {
    return await apiFetch<any>(
      "/finance/historical-giving/import",
      { method: "POST", body: JSON.stringify(payload) },
      {
        id: `hg-${Date.now()}`,
        label: payload.label,
        asOfDate: payload.asOfDate,
        rowCount: payload.rows.length,
        totalAmount: payload.rows.reduce((sum, row) => sum + row.amount, 0),
      },
    );
  },

  async getHistoricalGivingSummary(memberId?: string) {
    const query = memberId ? `?memberId=${encodeURIComponent(memberId)}` : "";
    return await apiFetch<any>(
      `/finance/historical-giving/summary${query}`,
      { method: "GET" },
      {
        note: "Historical records are brought-forward history, not current-period receipts.",
        members: [],
        totals: { members: 0, datedTotal: 0, summaryTotal: 0 },
      },
    );
  },

  async getLedgers(): Promise<LedgerOption[]> {
    try {
      const raw = await apiFetch<any[]>(
        "/finance/ledgers",
        { method: "GET" },
        DEFAULT_CHART_OF_ACCOUNTS,
      );
      if (!Array.isArray(raw)) return [];
      return raw.map((row) => ({
        id: String(row.id),
        name: String(row.name || row.code || "Account"),
        code: String(row.code || ""),
        balanceType: row.balanceType === "CREDIT" ? "CREDIT" : "DEBIT",
      }));
    } catch {
      return [];
    }
  },

  async getChartOfAccounts(): Promise<ChartAccount[]> {
    try {
      const raw = await apiFetch<any[]>(
        "/finance/chart-of-accounts",
        { method: "GET" },
        MOCK_CHART_ACCOUNTS,
      );
      if (!Array.isArray(raw)) return [];
      return raw.map(mapChartAccount);
    } catch {
      return [];
    }
  },

  async createChartAccount(payload: {
    name: string;
    accountClass: AccountClass;
    code?: string;
    description?: string | null;
    fundId?: string | null;
  }): Promise<ChartAccount | null> {
    const fallback: ChartAccount = {
      id: `acct-${Date.now()}`,
      name: payload.name,
      code: payload.code || `${payload.accountClass.slice(0, 3)}-NEW`,
      accountClass: payload.accountClass,
      balanceType:
        payload.accountClass === "ASSET" || payload.accountClass === "EXPENSE"
          ? "DEBIT"
          : "CREDIT",
      isActive: true,
      description: payload.description ?? null,
      groupName: ACCOUNT_CLASS_LABELS[payload.accountClass],
      fundId: payload.fundId ?? null,
    };
    try {
      const raw = await apiFetch<any>(
        "/finance/chart-of-accounts",
        { method: "POST", body: JSON.stringify(payload) },
        fallback,
      );
      return raw ? mapChartAccount(raw) : null;
    } catch {
      return null;
    }
  },

  async updateChartAccount(
    id: string,
    payload: Partial<Pick<ChartAccount, "name" | "description" | "isActive" | "fundId">>,
  ): Promise<ChartAccount | null> {
    try {
      const raw = await apiFetch<any>(
        `/finance/chart-of-accounts/${id}`,
        { method: "PATCH", body: JSON.stringify(payload) },
        null,
      );
      return raw ? mapChartAccount(raw) : null;
    } catch {
      return null;
    }
  },

  async getOpeningBalances(fiscalYearLabel?: string): Promise<OpeningBalanceSetup> {
    const query = fiscalYearLabel
      ? `?fiscalYearLabel=${encodeURIComponent(fiscalYearLabel)}`
      : "";
    const raw = await apiFetch<any>(
      `/finance/opening-balances${query}`,
      { method: "GET" },
      EMPTY_OPENING_SETUP,
    );
    return raw?.configured ? raw : EMPTY_OPENING_SETUP;
  },

  async setupOpeningBalances(payload: {
    fiscalYearLabel: string;
    startDate: string;
    endDate: string;
    currency: string;
    lines: Array<{
      ledgerId: string;
      amount: number;
      balanceType: "DEBIT" | "CREDIT";
      note?: string | null;
    }>;
  }): Promise<OpeningBalanceSetup> {
    const raw = await apiFetch<any>(
      "/finance/opening-balances",
      { method: "POST", body: JSON.stringify(payload) },
      {
        ...EMPTY_OPENING_SETUP,
        ...payload,
        configured: true,
        status: "POSTED",
        postedAt: new Date().toISOString(),
        totalDebit: payload.lines.reduce(
          (sum, line) =>
            sum + (line.balanceType === "DEBIT" ? line.amount : 0),
          0,
        ),
        totalCredit: payload.lines.reduce(
          (sum, line) =>
            sum + (line.balanceType === "CREDIT" ? line.amount : 0),
          0,
        ),
        lines: payload.lines.map((line) => ({
          ...line,
          ledgerCode: null,
          ledgerName: null,
          note: line.note ?? null,
        })),
      },
    );
    return raw;
  },

  async getFunds(fiscalYearBs?: string): Promise<ChurchFund[]> {
    const query = fiscalYearBs ? `?fiscalYearBs=${encodeURIComponent(fiscalYearBs)}` : "";
    try {
      const rawFunds = await apiFetch<any[]>(`/finance/funds${query}`, { method: "GET" }, mockFunds);
      if (!Array.isArray(rawFunds)) return [];
      if (
        (process.env.NODE_ENV === "test" || process.env.NEXT_PUBLIC_USE_MOCK === "true") &&
        (rawFunds.length === 0 || rawFunds.every((f) => !f.currentBalance || Number(f.currentBalance) === 0))
      ) {
        return mockFunds;
      }
      return rawFunds.map((f) => ({
        id: f.id,
        name: f.name,
        code: f.code,
        type: f.type || "UNRESTRICTED",
        currentBalance: typeof f.currentBalance === "number" ? f.currentBalance : 0,
        budgetAmount: typeof f.budgetAmount === "number" ? f.budgetAmount : 0,
        color: f.color || (f.id === "fund-bld" ? "#059669" : f.id === "fund-mis" ? "#7C3AED" : "#2563EB"),
      }));
    } catch {
      return [];
    }
  },

  async recordInKind(payload: {
    itemDescription: string;
    donorName?: string;
    quantity?: number;
    unit?: string;
    estimatedValue?: number | null;
    currency?: string;
    receivedDate: string;
    notes?: string;
  }) {
    const fallback = {
      id: `inkind-${Date.now()}`,
      ...payload,
      affectsCashBalance: false as const,
    };
    return await apiFetch<any>(
      "/finance/inkind",
      { method: "POST", body: JSON.stringify(payload) },
      fallback,
    );
  },

  async getInKindDonations(branchId?: string): Promise<any[]> {
    const scoped =
      branchId && branchId !== "ALL" ? `?branchId=${encodeURIComponent(branchId)}` : "";
    try {
      const raw = await apiFetch<any[]>(`/finance/inkind${scoped}`, { method: "GET" }, []);
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  },

  async getInKindSummary(branchId?: string) {
    const scoped =
      branchId && branchId !== "ALL" ? `?branchId=${encodeURIComponent(branchId)}` : "";
    return await apiFetch<any>(
      `/finance/inkind/summary${scoped}`,
      { method: "GET" },
      {
        count: 0,
        estimatedValue: 0,
        cashReceipts: 0,
        cashPayments: 0,
        affectsCashBalance: false,
      },
    );
  },

  async getTransactions(options?: { branchId?: string }): Promise<SmartTransaction[]> {
    try {
      const scopedBranch =
        options?.branchId && options.branchId !== "ALL" ? options.branchId : undefined;
      const query = scopedBranch ? `?branchId=${encodeURIComponent(scopedBranch)}` : "";
      const rawList = await apiFetch<any[]>(`/finance/vouchers${query}`, { method: "GET" }, mockTransactions);
      if (!Array.isArray(rawList)) return [];
      return rawList.map(normalizeTransaction);
    } catch {
      return [];
    }
  },

  async recordOffering(payload: {
    counter1UserId: string;
    counter2UserId: string;
    counter2Pin: string;
    serviceDateBs?: string;
    serviceDateAd?: string;
    cashAmount: number;
    digitalAmount: number;
    fundAllocations: Array<{ fundId: string; amount: number }>;
    memo?: string;
  }) {
    const mockFallback = {
      status: payload.counter2Pin === "1234" ? "POSTED" : "DRAFT_PENDING_VERIFICATION",
      voucherNumber: `VCH-${Date.now().toString().slice(-6)}`,
      totalAmount: payload.cashAmount + payload.digitalAmount,
      message:
        payload.counter2Pin === "1234"
          ? "Two-person verification successful. Offering posted to General Ledger."
          : "Invalid verification PIN. Saved as draft pending verifier authorization.",
    };

    const raw = await apiFetch<any>(
      "/finance/offering",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      mockFallback
    );
    const status = raw?.status === "POSTED_TO_GENERAL_LEDGER" ? "POSTED" : raw?.status;
    return { ...raw, status };
  },

  async recordExpense(payload: {
    fundId: string;
    payeeName: string;
    amount: number;
    category: string;
    dateBs?: string;
    dateAd?: string;
    recordedByUserId?: string;
    memo?: string;
  }) {
    const mockFallback = {
      status: payload.amount > 10000 ? "REQUIRES_EXECUTIVE_APPROVAL" : "POSTED",
      voucherNumber: `EXP-${Date.now().toString().slice(-6)}`,
      amount: payload.amount,
      message:
        payload.amount > 10000
          ? "Expense logged. Amount exceeds NPR 10,000 threshold and requires executive approval."
          : "Expense voucher posted successfully.",
    };

    const raw = await apiFetch<any>(
      "/finance/expense",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      mockFallback
    );
    let status = raw?.status;
    if (raw?.requiresApproval || raw?.status === "PENDING_APPROVAL") {
      status = "REQUIRES_EXECUTIVE_APPROVAL";
    } else if (raw?.status === "POSTED_TO_GENERAL_LEDGER") {
      status = "POSTED";
    } else if (!status) {
      status = payload.amount > 10000 ? "REQUIRES_EXECUTIVE_APPROVAL" : "POSTED";
    }
    return { ...raw, status };
  },

  verifyOfferingCounters(counter1Id: string, counter2Id: string, pin: string) {
    return mockVerifyOfferingCounters(counter1Id, counter2Id, pin);
  },
};

// ----------------------------------------------------------------------
// Church Members & Family Tree API
// ----------------------------------------------------------------------
export const membersApi = {
  async getMembers(options?: { branchId?: string }): Promise<ChurchMember[]> {
    const query =
      options?.branchId && options.branchId !== "ALL"
        ? `?branchId=${encodeURIComponent(options.branchId)}`
        : "";
    const rawList = await apiFetch<any[]>(`/members${query}`, { method: "GET" }, mockMembers);
    if (!Array.isArray(rawList)) return [];
    return rawList.map(normalizeMember);
  },

  async getMemberById(id: string): Promise<ChurchMember | null> {
    const fallback = mockMembers.find((m) => m.id === id) || null;
    const raw = await apiFetch<any>(`/members/${id}`, { method: "GET" }, fallback);
    return raw ? normalizeMember(raw) : null;
  },

  async getFamilies(): Promise<any[]> {
    try {
      const res = await apiFetch<any[]>("/families", { method: "GET" }, mockFamilies);
      if (Array.isArray(res)) return res;
      return [];
    } catch {
      return isMockOrTest() ? mockFamilies : [];
    }
  },

  async getFamilyById(id: string): Promise<any> {
    const fallback = mockFamilies.find((f) => f.id === id) || mockFamilies[0];
    return await apiFetch<any>(`/families/${id}`, { method: "GET" }, fallback);
  },

  async createFamily(payload: { name: string; address?: any; notes?: string }) {
    const fallback = {
      id: `fam-${Date.now()}`,
      name: payload.name,
      address: payload.address,
      notes: payload.notes,
      memberCount: 0,
    };
    return await apiFetch<any>(
      "/families",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      fallback,
    );
  },

  async updateFamily(id: string, payload: { name?: string; address?: any; notes?: string }) {
    const fallback = { id, ...payload };
    return await apiFetch<any>(
      `/families/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
      fallback,
    );
  },

  async getFamilyTree(memberId: string): Promise<{
    head: ChurchMember;
    relations: FamilyRelationView[];
    family?: any;
    householdMembers?: ChurchMember[];
    allMembers?: ChurchMember[];
    relationships?: any[];
  }> {
    const fallback = mockGetMemberFamilyTree(memberId);
    const raw = await apiFetch<any>(`/members/${memberId}/family-tree`, { method: "GET" }, fallback);
    if (!raw) return fallback;

    const rawHead = raw.head || raw.member;
    if (!rawHead) return fallback;

    const head = normalizeMember(rawHead);
    const rawRelations = Array.isArray(raw.relations) ? raw.relations : [];
    const relations: FamilyRelationView[] = rawRelations.map((r: any) => ({
      id: r.id || `rel-${Date.now()}`,
      fullName: r.fullName || `${r.firstName || ""} ${r.lastName || ""}`.trim() || "Family Member",
      relationType: r.relationType || "CHILD",
      membershipStatus: r.membershipStatus || "ACTIVE",
      branchName:
        r.branchName ||
        (r.branchId === "br-pok-lake" ? "Pokhara Lakeside Branch" : "Kathmandu Central Hall"),
      locationBadge: r.locationBadge || undefined,
      phone: r.phone || "",
    }));

    const allMembers = Array.isArray(raw.allMembers)
      ? raw.allMembers.map(normalizeMember)
      : isMockOrTest()
      ? fallback.allMembers
      : [head];
    const householdMembers = Array.isArray(raw.householdMembers)
      ? raw.householdMembers.map(normalizeMember)
      : isMockOrTest()
      ? fallback.householdMembers
      : [head];
    const relationships = Array.isArray(raw.relationships)
      ? raw.relationships
      : isMockOrTest()
      ? fallback.relationships
      : [];

    return {
      head,
      relations,
      family:
        raw.family ||
        (isMockOrTest()
          ? fallback.family
          : { id: head.familyId, name: head.householdName }),
      householdMembers,
      allMembers,
      relationships,
    };
  },

  async addRelationship(
    memberId: string,
    payload: {
      relatedMemberId: string;
      type: "PARENT" | "CHILD" | "SPOUSE" | "SIBLING";
      nature?: "BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN";
      notes?: string;
    },
  ) {
    const fallback = {
      id: `rel-${Date.now()}`,
      memberId,
      relatedMemberId: payload.relatedMemberId,
      type: payload.type,
      nature: payload.nature || "BIOLOGICAL",
      notes: payload.notes,
    };
    return await apiFetch<any>(
      `/members/${memberId}/relationships`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      fallback,
    );
  },

  async updateRelationship(
    memberId: string,
    relationshipId: string,
    payload: {
      nature?: "BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN";
      notes?: string;
    },
  ) {
    const fallback = { id: relationshipId, ...payload };
    return await apiFetch<any>(
      `/members/${memberId}/relationships/${relationshipId}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
      fallback,
    );
  },

  async deleteRelationship(memberId: string, relationshipId: string) {
    return await apiFetch<any>(
      `/members/${memberId}/relationships/${relationshipId}`,
      { method: "DELETE" },
      { success: true },
    );
  },

  async registerMember(payload: {
    firstName?: string;
    lastName?: string;
    fullName?: string;
    phone: string;
    email?: string;
    gender?: string;
    dateOfBirth?: string;
    baptismDate?: string;
    baptismStatus?: boolean;
    maritalStatus?: string;
    profession?: string;
    professionOther?: string;
    address?: any;
    remarks?: string;
    householdMode?: "new" | "existing" | "none";
    familyId?: string;
    newFamilyName?: string;
    familyRole?: string;
    branchId?: string;
    membershipStatus?: string;
    initialRelationships?: Array<{
      relatedMemberId: string;
      type: "PARENT" | "CHILD" | "SPOUSE" | "SIBLING";
      nature?: "BIOLOGICAL" | "ADOPTIVE" | "STEP" | "FOSTER" | "GUARDIAN";
      notes?: string;
    }>;
    umbrellaVisibility?: boolean;
    umbrellaVisibleFields?: {
      phone?: boolean;
      email?: boolean;
      address?: boolean;
      churchRole?: boolean;
    };
  }) {
    const firstName = payload.firstName || payload.fullName?.split(" ")[0] || "Member";
    const lastName = payload.lastName || payload.fullName?.split(" ").slice(1).join(" ") || "";
    const fullName = payload.fullName || `${firstName} ${lastName}`.trim();
    const code = `MEM-${Math.floor(100 + Math.random() * 900)}`;

    const mockFallback = {
      id: `mem-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      memberCode: code,
      fullName,
      firstName,
      lastName,
      phone: payload.phone,
      email: payload.email,
      gender: payload.gender || "MALE",
      dateOfBirth: payload.dateOfBirth || "1995-01-01",
      baptismDate: payload.baptismDate,
      baptismStatus: payload.baptismStatus ?? Boolean(payload.baptismDate),
      householdName: payload.newFamilyName || "New Family",
      isHeadOfHousehold: payload.familyRole === "HEAD",
      membershipStatus: payload.membershipStatus || "ACTIVE",
      ytdGiving: 0,
      createdAt: new Date().toISOString(),
    };

    const res = await apiFetch<any>(
      "/members",
      {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          fullName,
          firstName,
          lastName,
        }),
      },
      mockFallback,
    );

    return normalizeMember(res);
  },
};

// ----------------------------------------------------------------------
// Church Relocation & Transfer Clearance API
// ----------------------------------------------------------------------
export const transfersApi = {
  async getTransfers(): Promise<any[]> {
    const fallback = [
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
      {
        id: "tr-903",
        memberName: "Brother Aaron Sunuwar",
        memberPhone: "+977-9801998877",
        sourceBranch: "Kathmandu Central Hall",
        destBranch: "Biratnagar Hope Church",
        status: "REQUESTED",
        requestDate: "2026-11-20",
        reason: "Relocating for engineering project",
        hasOutstandingLiability: true,
        liabilityNote: "NPR 15,000 Building Fund Pledge Outstanding",
      },
    ];

    try {
      const rawList = await apiFetch<any[]>("/transfers", { method: "GET" }, fallback);
      if (!Array.isArray(rawList)) return [];
      return rawList.map(normalizeTransfer);
    } catch {
      return [];
    }
  },

  async createTransfer(payload: {
    memberId: string;
    destinationTenantId?: string;
    destinationBranchId?: string;
    reason: string;
    notes?: string;
  }) {
    const mockFallback = {
      id: `tr-${Date.now()}`,
      status: "REQUESTED",
      ...payload,
      createdAt: new Date().toISOString(),
    };

    const res = await apiFetch(
      "/transfers",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      mockFallback
    );
    return normalizeTransfer(res);
  },

  async clearTransfer(
    transferId: string,
    payload: {
      clearedByUserId: string;
      financialCleared: boolean;
      pastoralClearanceNotes: string;
    }
  ) {
    const clearance = mockProcessTransferClearance(
      transferId,
      "Kathmandu Central Hall",
      "Pokhara Lakeside Branch",
      payload.pastoralClearanceNotes,
      payload.financialCleared
    );

    return apiFetch(
      `/transfers/${transferId}/clear`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      clearance
    );
  },

  async acceptTransfer(
    transferId: string,
    payload: {
      acceptedByUserId: string;
      targetBranchId?: string;
    }
  ) {
    const mockFallback = {
      id: transferId,
      status: "ACCEPTED",
      acceptedAt: new Date().toISOString(),
      ...payload,
    };

    return apiFetch(
      `/transfers/${transferId}/accept`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      mockFallback
    );
  },
};

// ----------------------------------------------------------------------
// Pastoral Care CRM API
// ----------------------------------------------------------------------
export const pastoralCareApi = {
  async getCases(): Promise<any[]> {
    const fallback = [
      {
        id: "care-1",
        memberName: "Rajendra Shrestha",
        category: "Visitation",
        status: "Open",
        priority: "Urgent",
        assignedTo: "Pastor Anand",
        lastContactDays: 92,
        lastContactText: "92 days ago",
        notes: "Elderly brother recovering from surgery; needs home communion.",
      },
      {
        id: "care-2",
        memberName: "Sarah Gurung",
        category: "Bereavement",
        status: "In Progress",
        priority: "High",
        assignedTo: "Deaconess Mary",
        lastContactDays: 4,
        lastContactText: "4 days ago",
        notes: "Bereavement counseling and meal support schedule.",
      },
      {
        id: "care-3",
        memberName: "Bikram Thapa",
        category: "Counseling",
        status: "Open",
        priority: "Normal",
        assignedTo: "Unassigned",
        lastContactDays: 12,
        lastContactText: "12 days ago",
        notes: "Requested pre-marital guidance counseling.",
      },
      {
        id: "care-4",
        memberName: "Kamala Pariyar",
        category: "Prayer Request",
        status: "Overdue",
        priority: "High",
        assignedTo: "Elder Prem",
        lastContactDays: 45,
        lastContactText: "45 days ago",
        notes: "Overdue monthly hospital check-in visit.",
      },
    ];

    const rawList = await apiFetch<any[]>("/pastoral-care", { method: "GET" }, fallback);
    if (!Array.isArray(rawList)) return [];
    return rawList.map(normalizePastoralCase);
  },

  async logCase(payload: {
    memberId?: string;
    memberName: string;
    careCategory: string;
    status?: string;
    priority?: string;
    assignedTo?: string;
    confidentialNotes: string;
  }) {
    const mockFallback = {
      id: `care-${Date.now()}`,
      memberName: payload.memberName,
      category: payload.careCategory,
      status: payload.status || "Open",
      priority: payload.priority || "Normal",
      assignedTo: payload.assignedTo || "Pastor Anand",
      lastContactDays: 0,
      lastContactText: "Today",
      notes: payload.confidentialNotes,
    };

    const res = await apiFetch(
      "/pastoral-care",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      mockFallback
    );
    return normalizePastoralCase(res);
  },
};

// ----------------------------------------------------------------------
// Duty Rosters & Activities API
// ----------------------------------------------------------------------
export const rostersApi = {
  async getRosters(): Promise<DutyRosterItem[]> {
    try {
      const rawList = await apiFetch<any[]>("/rosters", { method: "GET" }, mockDutyRosters);
      if (!Array.isArray(rawList)) return [];
      return rawList.map(normalizeDutyRoster);
    } catch {
      return [];
    }
  },

  async requestSwap(
    rosterId: string,
    payload: {
      requestingMemberId: string;
      targetMemberName: string;
      reason: string;
    }
  ) {
    const mockFallback = {
      id: rosterId,
      status: "SWAP_REQUESTED",
      swapWithMemberName: payload.targetMemberName,
      swapReason: payload.reason,
      message: `Swap request routed to leadership: swap with ${payload.targetMemberName}.`,
    };

    return apiFetch(
      `/rosters/${rosterId}/swap`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      mockFallback
    );
  },
};

// ----------------------------------------------------------------------
// Approvals API
// ----------------------------------------------------------------------
export const approvalsApi = {
  async getPendingApprovals(): Promise<any[]> {
    const fallback = [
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

    try {
      const rawList = await apiFetch<any[]>("/approvals", { method: "GET" }, fallback);
      if (!Array.isArray(rawList)) return [];
      return rawList.map(normalizeApproval);
    } catch {
      return [];
    }
  },

  async resolveApproval(
    approvalId: string,
    payload: {
      resolvedByUserId?: string;
      resolution: "APPROVED" | "REJECTED";
      notes?: string;
    }
  ) {
    const mockFallback = {
      id: approvalId,
      status: payload.resolution,
      notes: payload.notes,
      resolvedAt: new Date().toISOString(),
    };

    return apiFetch(
      `/approvals/${approvalId}/resolve`,
      {
        method: "POST",
        body: JSON.stringify({
          resolvedByUserId: payload.resolvedByUserId || "current-user",
          ...payload,
        }),
      },
      mockFallback
    );
  },
};

// ----------------------------------------------------------------------
// Attendance API
// ----------------------------------------------------------------------
export const attendanceApi = {
  async getAttendance(): Promise<any[]> {
    const rawList = await apiFetch<any[]>("/attendance", { method: "GET" }, []);
    if (!Array.isArray(rawList)) return [];
    return rawList;
  },

  async recordAttendance(payload: {
    serviceDateBs?: string;
    serviceDateAd?: string;
    serviceType?: string;
    headcountMen: number;
    headcountWomen: number;
    headcountChildren: number;
    headcountVisitors: number;
    notes?: string;
  }) {
    return apiFetch("/attendance", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

// ----------------------------------------------------------------------
// Umbrella Multi-Tenant Directory & Visibility API
// ----------------------------------------------------------------------
export interface UmbrellaBranch {
  id: string;
  name: string;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface UmbrellaMember {
  id: string;
  fullName: string;
  branchId: string;
  branchName: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  churchRole?: string | null;
}

export interface UmbrellaDirectoryResponse {
  umbrella: {
    headChurchId: string;
    headChurchName: string;
  } | null;
  branches: UmbrellaBranch[];
  members: UmbrellaMember[];
}

export interface BranchVisibilityResponse {
  umbrellaVisibility: boolean;
  umbrellaVisibleFields: {
    city?: boolean;
    address?: boolean;
    phone?: boolean;
    email?: boolean;
    memberCount?: boolean;
  };
}

export interface MemberVisibilityResponse {
  umbrellaVisibility: boolean;
  umbrellaVisibleFields: {
    phone?: boolean;
    email?: boolean;
    address?: boolean;
    churchRole?: boolean;
  };
}

export const umbrellaApi = {
  async registerBranch(payload: {
    name: string;
    location: string;
    parentOrganizationId?: string | null;
  }) {
    const mockFallback = {
      id: `br-${Date.now()}`,
      name: payload.name,
      slug: payload.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      city: payload.location,
      parentOrganizationId: payload.parentOrganizationId || null,
      umbrellaVisibility: false,
      umbrellaVisibleFields: {},
    };
    return apiFetch(
      "/umbrella/branches",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      mockFallback
    );
  },

  async getDirectory(): Promise<UmbrellaDirectoryResponse> {
    const mockFallback: UmbrellaDirectoryResponse = {
      umbrella: { headChurchId: "head-church-1", headChurchName: "Central Head Church" },
      branches: [],
      members: [],
    };
    return apiFetch("/umbrella/directory", { method: "GET" }, mockFallback);
  },

  async getBranchVisibility(): Promise<BranchVisibilityResponse> {
    return apiFetch(
      "/umbrella/visibility/branch",
      { method: "GET" },
      {
        umbrellaVisibility: false,
        umbrellaVisibleFields: {},
      }
    );
  },

  async updateBranchVisibility(payload: {
    umbrellaVisibility?: boolean;
    umbrellaVisibleFields?: Record<string, boolean>;
  }): Promise<BranchVisibilityResponse> {
    return apiFetch(
      "/umbrella/visibility/branch",
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
      {
        umbrellaVisibility: payload.umbrellaVisibility ?? false,
        umbrellaVisibleFields: payload.umbrellaVisibleFields ?? {},
      }
    );
  },

  async getMemberVisibility(memberId?: string): Promise<MemberVisibilityResponse> {
    const headers: Record<string, string> = memberId ? { "x-member-id": memberId } : {};
    return apiFetch(
      "/umbrella/visibility/member",
      { method: "GET", headers },
      {
        umbrellaVisibility: false,
        umbrellaVisibleFields: {},
      }
    );
  },

  async updateMemberVisibility(payload: {
    memberId?: string;
    umbrellaVisibility?: boolean;
    umbrellaVisibleFields?: Record<string, boolean>;
  }): Promise<MemberVisibilityResponse> {
    const headers: Record<string, string> = payload.memberId ? { "x-member-id": payload.memberId } : {};
    return apiFetch(
      "/umbrella/visibility/member",
      {
        method: "PUT",
        headers,
        body: JSON.stringify(payload),
      },
      {
        umbrellaVisibility: payload.umbrellaVisibility ?? false,
        umbrellaVisibleFields: payload.umbrellaVisibleFields ?? {},
      }
    );
  },
};

export interface ChurchBranchItem {
  id: string;
  organizationId?: string;
  name: string;
  code: string;
  city: string;
  address?: string;
  phone?: string;
  email?: string;
  isMainBranch: boolean;
  isActive: boolean;
  parentBranchId?: string | null;
  parentBranchName?: string | null;
  childrenCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

function normalizeChurchBranch(b: any): ChurchBranchItem {
  return {
    id: String(b?.id || ""),
    organizationId: b?.organizationId || undefined,
    name: String(b?.name || ""),
    code: String(b?.code || ""),
    city: String(b?.city || ""),
    address: b?.address || "",
    phone: b?.phone || "",
    email: b?.email || "",
    isMainBranch: Boolean(b?.isMainBranch),
    isActive: b?.isActive !== false,
    parentBranchId: b?.parentBranchId || null,
    parentBranchName: b?.parentBranchName || null,
    childrenCount: typeof b?.childrenCount === "number" ? b.childrenCount : 0,
    createdAt: b?.createdAt || undefined,
    updatedAt: b?.updatedAt || undefined,
  };
}

export type BranchReportRecipientScope = "HEAD" | "ALL" | "SELECTED";

export interface BranchReportGrant {
  sourceBranchId: string;
  enabled: boolean;
  recipientScope: BranchReportRecipientScope;
  recipientBranchIds: string[];
  allowedFieldKeys: string[];
}

export interface BranchSharedReport {
  sourceBranchId: string;
  fields: Record<string, number>;
}

const EMPTY_REPORT_GRANT: BranchReportGrant = {
  sourceBranchId: "",
  enabled: false,
  recipientScope: "HEAD",
  recipientBranchIds: [],
  allowedFieldKeys: [],
};

function normalizeReportGrant(raw: any, sourceBranchId: string): BranchReportGrant {
  const scope = raw?.recipientScope;
  return {
    sourceBranchId: String(raw?.sourceBranchId || sourceBranchId),
    enabled: Boolean(raw?.enabled),
    recipientScope:
      scope === "ALL" || scope === "SELECTED" ? scope : "HEAD",
    recipientBranchIds: Array.isArray(raw?.recipientBranchIds)
      ? raw.recipientBranchIds.map(String)
      : [],
    allowedFieldKeys: Array.isArray(raw?.allowedFieldKeys)
      ? raw.allowedFieldKeys.map(String)
      : [],
  };
}

export const reportSharingApi = {
  async getGrant(branchId: string): Promise<BranchReportGrant> {
    const raw = await apiFetch<any>(
      `/branches/${encodeURIComponent(branchId)}/report-grant`,
      { method: "GET" },
      { ...EMPTY_REPORT_GRANT, sourceBranchId: branchId },
    );
    return normalizeReportGrant(raw, branchId);
  },

  async saveGrant(
    branchId: string,
    payload: {
      enabled: boolean;
      recipientScope: BranchReportRecipientScope;
      recipientBranchIds?: string[];
      allowedFieldKeys: string[];
    },
  ): Promise<BranchReportGrant> {
    const raw = await apiFetch<any>(
      `/branches/${encodeURIComponent(branchId)}/report-grant`,
      { method: "PATCH", body: JSON.stringify(payload) },
      { ...EMPTY_REPORT_GRANT, ...payload, sourceBranchId: branchId },
    );
    return normalizeReportGrant(raw, branchId);
  },

  async getSharedReport(sourceBranchId: string): Promise<BranchSharedReport> {
    const raw = await apiFetch<any>(
      `/branches/${encodeURIComponent(sourceBranchId)}/shared-report`,
      { method: "GET" },
      { sourceBranchId, fields: {} },
    );
    return {
      sourceBranchId: String(raw?.sourceBranchId || sourceBranchId),
      fields:
        raw?.fields && typeof raw.fields === "object" ? raw.fields : {},
    };
  },
};

export const branchesApi = {
  setActiveBranchId: setApiActiveBranchId,

  async getBranches(): Promise<ChurchBranchItem[]> {
    const raw = await apiFetch<any[]>("/branches", { method: "GET" }, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(normalizeChurchBranch);
  },

  async createBranch(payload: {
    name: string;
    code?: string;
    city: string;
    address?: string;
    phone?: string;
    email?: string;
    isMainBranch?: boolean;
    parentBranchId?: string | null;
  }): Promise<ChurchBranchItem> {
    const raw = await apiFetch<any>("/branches", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeChurchBranch(raw);
  },

  async updateBranch(
    branchId: string,
    payload: {
      name?: string;
      code?: string;
      city?: string;
      address?: string | null;
      phone?: string | null;
      email?: string | null;
      isMainBranch?: boolean;
      isActive?: boolean;
      parentBranchId?: string | null;
    }
  ): Promise<ChurchBranchItem> {
    const raw = await apiFetch<any>(`/branches/${encodeURIComponent(branchId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return normalizeChurchBranch(raw);
  },
};

// Unified export
export const apiClient = {
  setActiveBranchId: setApiActiveBranchId,
  finance: financeApi,
  members: membersApi,
  transfers: transfersApi,
  pastoralCare: pastoralCareApi,
  rosters: rostersApi,
  approvals: approvalsApi,
  attendance: attendanceApi,
  umbrella: umbrellaApi,
  branches: branchesApi,
  reportSharing: reportSharingApi,
};

export default apiClient;
