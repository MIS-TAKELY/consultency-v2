/**
 * Local Opaque-Box Contract Types for tests/e2e-admin-manage/
 * Mirrors PROJECT.md Interface Contracts #1–#13 without importing M1/M2 source files.
 */

export type PlanTier = "STARTER" | "GROWTH" | "ENTERPRISE";
export type TenantStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED" | "PENDING_APPROVAL";
export type PasswordResetMode = "reset_link" | "temp_password";
export type TenantUserRole =
  | "PASTOR"
  | "TREASURER"
  | "BRANCH_HEAD"
  | "CHURCH_HEAD"
  | "MEMBER";

export interface PlanLimits {
  maxMembers: number;
  maxBranches: number;
  monthlyPriceNpr: number;
}

export interface TenantBranchSummary {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  isMainBranch: boolean;
  isActive: boolean;
}

export interface TenantUserSummary {
  id: string;
  name: string;
  email: string;
  role: string;
  organizationRole?: string;
  emailVerified?: boolean;
  needsPasswordChange: boolean;
  banned: boolean;
  banReason?: string | null;
  banExpires?: string | null;
  activeSessionsCount: number;
  pinConfigured?: boolean;
  createdAt: string;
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
  suspensionReason?: string | null;
  archivedAt?: string | null;
  trialEndsAt?: string | null;
  subscriptionEndsAt?: string | null;
  memberLimitOverride?: number | null;
  branchLimitOverride?: number | null;
  planLimits: PlanLimits;
  branches: TenantBranchSummary[];
  users: TenantUserSummary[];
  recentAuditLogs: AuditLogRecord[];
}

export interface TenantListRecord {
  id: string;
  name: string;
  slug: string;
  denomination: string;
  branchesCount: number;
  totalMembers: number;
  subscriptionPlan: PlanTier;
  status: TenantStatus;
  isActive?: boolean;
  customDomain?: string | null;
  createdAt: string;
  contactEmail: string;
  contactPhone: string;
}

export interface UpdateTenantPayload {
  name?: string;
  slug?: string;
  denomination?: string;
  customDomain?: string | null;
  contactEmail?: string;
  contactPhone?: string;
  city?: string | null;
  country?: string | null;
  notes?: string | null;
  isNetworkHead?: boolean;
  parentOrganizationId?: string | null;
  trialEndsAt?: string | null;
  subscriptionEndsAt?: string | null;
  memberLimitOverride?: number | null;
  branchLimitOverride?: number | null;
}

export interface SendPasswordResetPayload {
  userId?: string;
  email?: string;
  mode?: PasswordResetMode;
  redirectTo?: string;
}

export interface SendPasswordResetResponse {
  success: boolean;
  emailSent: boolean;
  mode: PasswordResetMode;
  recipientEmail: string;
  targetUserId: string;
  targetUserName: string;
  expiresAt?: string;
  messageId?: string;
  error?: string;
}

export interface BanUserPayload {
  banned: boolean;
  reason?: string;
  expiresAt?: string | null;
}

export interface RevokeSessionsResponse {
  success: boolean;
  revokedCount: number;
}

export interface UpdateStatusPayload {
  status: "ACTIVE" | "SUSPENDED";
  reason?: string;
}

export interface UpdatePlanPayload {
  plan: PlanTier;
}

export interface CreateTenantUserPayload {
  name: string;
  email: string;
  role: TenantUserRole;
  branchId?: string;
  pin?: string;
}

export interface CreateTenantUserResponse {
  user: TenantUserSummary;
  emailSent: boolean;
  messageId?: string;
  error?: string;
}

export interface ResetPinResponse {
  success: boolean;
  emailSent: boolean;
  recipientEmail: string;
  messageId?: string;
  error?: string;
}

export interface CreateTenantBranchPayload {
  name: string;
  code?: string;
  city: string;
  address?: string;
  phone?: string;
  email?: string;
  isMainBranch?: boolean;
}

export interface PlatformMetricsRecord {
  activeTenants: number;
  totalBranches: number;
  totalCongregants: number;
  mrr: number;
  mrrCurrency: string;
  uptimePercent: number;
  systemHealth: string;
}

export interface CapturedEmail {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  messageId: string;
  timestamp: string;
}

export type E2EMode = "mock" | "live" | "external";
