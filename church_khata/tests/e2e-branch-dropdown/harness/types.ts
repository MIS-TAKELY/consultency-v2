/**
 * Local Opaque-Box Contract Types for tests/e2e-branch-dropdown/
 * Mirrors PROJECT.md Feature Inventory (F1–F9) & Interface Contracts
 * without static imports of apps/ or packages/.
 */

export type PlanTier = "STARTER" | "GROWTH" | "ENTERPRISE";
export type TenantStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED" | "PENDING_APPROVAL";
export type BranchUserRole =
  | "SUPER_ADMIN"
  | "CHURCH_HEAD"
  | "PASTOR"
  | "OWNER"
  | "ADMIN"
  | "BRANCH_HEAD"
  | "TREASURER"
  | "MEMBER";

export interface PlanLimits {
  maxMembers: number;
  maxBranches: number;
  monthlyPriceNpr: number;
}

export interface BranchRecord {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  isMainBranch: boolean;
  isActive: boolean;
  parentBranchId: string | null;
  parentBranchName: string | null;
  childrenCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateBranchPayload {
  name: string;
  code?: string;
  city: string;
  address?: string;
  phone?: string;
  email?: string;
  isMainBranch?: boolean;
  parentBranchId?: string | null;
}

export interface UpdateBranchPayload {
  name?: string;
  code?: string;
  city?: string;
  address?: string;
  phone?: string;
  email?: string;
  isMainBranch?: boolean;
  isActive?: boolean;
  parentBranchId?: string | null;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  tenantId?: string | null;
  tenantName: string;
  action: string;
  details?: Record<string, unknown> | string | null;
  ipAddress: string;
  status: "SUCCESS" | "FAILED" | "WARNING";
}

export interface TenantDetailRecord {
  id: string;
  name: string;
  slug: string;
  denomination: string;
  customDomain: string | null;
  isNetworkHead: boolean;
  parentOrganizationId: string | null;
  subscriptionPlan: PlanTier;
  status: TenantStatus;
  isActive: boolean;
  branchesCount: number;
  totalMembers: number;
  activeSessionsCount: number;
  createdAt: string;
  updatedAt?: string;
  contactEmail: string;
  contactPhone: string;
  city?: string | null;
  country?: string | null;
  notes?: string | null;
  memberLimitOverride?: number | null;
  branchLimitOverride?: number | null;
  planLimits: PlanLimits;
  branches: BranchRecord[];
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    organizationRole?: string;
  }>;
  recentAuditLogs: AuditLogRecord[];
}

export interface FinanceFundRecord {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  balance: number;
}

export interface FinanceOfferingPayload {
  fundId: string;
  amount: number;
  date?: string;
  description?: string;
  voucherNo?: string;
}

export interface FinanceExpensePayload {
  fundId: string;
  amount: number;
  date?: string;
  description?: string;
  voucherNo?: string;
}

export interface FinanceVoucherRecord {
  id: string;
  organizationId: string;
  branchId?: string | null;
  voucherNo: string;
  fundId: string;
  type: "OFFERING" | "EXPENSE" | string;
  amount?: number;
  totalAmount?: number;
  date: string;
  description?: string;
  narration?: string;
}

export interface RegisterMemberPayload {
  fullName: string;
  phone: string;
  email?: string;
  branchId?: string;
  gender?: "MALE" | "FEMALE" | "OTHER";
  membershipStatus?: "ACTIVE" | "PROSPECTIVE";
}

export interface MemberRecord {
  id: string;
  organizationId: string;
  branchId?: string | null;
  memberCode?: string;
  fullName: string;
  phone: string;
  email?: string | null;
  membershipStatus?: string;
}

export interface BranchContextContractValue {
  currentRole: string;
  userRole?: string;
  activeBranchId: string;
  assignedBranchId: string;
  isLocked: boolean;
  isLockedToBranch?: boolean;
  isProvided: boolean;
  branches?: BranchRecord[];
  isLoadingBranches?: boolean;
  branchesError?: string | null;
  canSwitchBranches?: boolean;
  canManageBranches?: boolean;
  setActiveBranchId: (branchId: string) => void;
  setRole: (role: any) => void;
  refreshBranches?: () => Promise<void>;
}

export type E2EMode = "mock" | "live" | "external";
