export interface TenantRecord {
  id: string;
  name: string;
  slug: string;
  denomination: string;
  branchesCount: number;
  totalMembers: number;
  subscriptionPlan: "STARTER" | "GROWTH" | "ENTERPRISE";
  status: "ACTIVE" | "PENDING_APPROVAL" | "SUSPENDED" | "ARCHIVED";
  createdAt: string;
  contactEmail: string;
  contactPhone: string;
  customDomain?: string;
}

export interface TenantBranchRecord {
  id: string;
  organizationId?: string;
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  isMainBranch: boolean;
  isActive: boolean;
  parentBranchId?: string | null;
  parentBranchName?: string | null;
  childrenCount?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface TenantUserRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  pinConfigured: boolean;
  needsPasswordChange: boolean;
  banned: boolean;
  sessionsCount: number;
  lastSessionAt: string | null;
  createdAt: string;
}

export interface TenantDetail extends TenantRecord {
  customDomain: string;
  activeSessions: number;
  branches: TenantBranchRecord[];
  users: TenantUserRecord[];
  recentAuditLogs?: any[];
}

export interface CredentialActionResponse {
  success: boolean;
  userId?: string;
  email?: string;
  emailSent?: boolean;
  messageId?: string;
  error?: string;
  sessionsRevoked?: boolean;
  revoked?: number;
}

export interface PlatformMetrics {
  activeTenants: number;
  totalBranches: number;
  totalCongregants: number;
  mrr: number; // in USD or NPR
  mrrCurrency: string;
  uptimePercent: number;
  systemHealth: "OPTIMAL" | "DEGRADED" | "DOWN";
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  tenantName: string;
  action: string;
  ipAddress: string;
  status: "SUCCESS" | "FAILED" | "SECURITY_ALERT";
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  priceMonthly: number;
  currency: string;
  memberLimit: number;
  branchLimit: number;
  features: string[];
}

export const mockPlatformMetrics: PlatformMetrics = {
  activeTenants: 48,
  totalBranches: 124,
  totalCongregants: 18450,
  mrr: 142000,
  mrrCurrency: "NPR",
  uptimePercent: 99.98,
  systemHealth: "OPTIMAL",
};

export const mockTenants: TenantRecord[] = [
  {
    id: "ten-01",
    name: "Grace Community Fellowship Nepal",
    slug: "grace-nepal",
    denomination: "Baptist / Evangelical",
    branchesCount: 8,
    totalMembers: 1420,
    subscriptionPlan: "ENTERPRISE",
    status: "ACTIVE",
    createdAt: "2025-01-15",
    contactEmail: "admin@gracenepal.org",
    contactPhone: "+977-9841234567",
  },
  {
    id: "ten-02",
    name: "Living Hope Assembly Church",
    slug: "living-hope",
    denomination: "Pentecostal / Assemblies of God",
    branchesCount: 3,
    totalMembers: 480,
    subscriptionPlan: "GROWTH",
    status: "ACTIVE",
    createdAt: "2025-03-22",
    contactEmail: "pastor@livinghope.org.np",
    contactPhone: "+977-9856012345",
  },
  {
    id: "ten-03",
    name: "Bethel Church Pokhara Network",
    slug: "bethel-pokhara",
    denomination: "Independent",
    branchesCount: 5,
    totalMembers: 890,
    subscriptionPlan: "GROWTH",
    status: "ACTIVE",
    createdAt: "2025-06-10",
    contactEmail: "office@bethelpokhara.org",
    contactPhone: "+977-9801234567",
  },
  {
    id: "ten-04",
    name: "Shalom Peace Fellowship Dharan",
    slug: "shalom-dharan",
    denomination: "Presbyterian",
    branchesCount: 1,
    totalMembers: 145,
    subscriptionPlan: "STARTER",
    status: "PENDING_APPROVAL",
    createdAt: "2026-11-18",
    contactEmail: "shalom.dharan@gmail.com",
    contactPhone: "+977-9812345678",
  },
  {
    id: "ten-05",
    name: "Himalayan Covenant Church",
    slug: "himalayan-covenant",
    denomination: "Covenant Fellowship",
    branchesCount: 2,
    totalMembers: 210,
    subscriptionPlan: "STARTER",
    status: "ACTIVE",
    createdAt: "2025-09-04",
    contactEmail: "info@himalayancovenant.org",
    contactPhone: "+977-9849876543",
  },
];

export const mockAuditLogs: AuditLogItem[] = [
  {
    id: "log-101",
    timestamp: "2026-11-20 21:45:10",
    actorName: "SuperAdmin (Platform Root)",
    actorRole: "SUPER_ADMIN",
    tenantName: "Platform Global",
    action: "BACKUP_SNAPSHOT_COMPLETED (Snapshot #8921)",
    ipAddress: "103.10.28.45",
    status: "SUCCESS",
  },
  {
    id: "log-102",
    timestamp: "2026-11-20 18:22:04",
    actorName: "Pastor Samuel Thapa",
    actorRole: "CHURCH_HEAD",
    tenantName: "Grace Community Fellowship Nepal",
    action: "INTER_BRANCH_TRANSFER_APPROVED (Member ID #M-409)",
    ipAddress: "27.34.18.91",
    status: "SUCCESS",
  },
  {
    id: "log-103",
    timestamp: "2026-11-20 14:10:55",
    actorName: "Treasurer Sunita Rai",
    actorRole: "BRANCH_HEAD",
    tenantName: "Living Hope Assembly Church",
    action: "OFFERING_BATCH_VERIFIED (Dual-auth NPR 45,200)",
    ipAddress: "49.244.102.12",
    status: "SUCCESS",
  },
  {
    id: "log-104",
    timestamp: "2026-11-20 11:05:30",
    actorName: "System Security Monitor",
    actorRole: "SYSTEM",
    tenantName: "Bethel Church Pokhara Network",
    action: "FAILED_LOGIN_ATTEMPT_RATE_LIMITED (IP blocked 15m)",
    ipAddress: "185.220.101.5",
    status: "SECURITY_ALERT",
  },
];

export const mockSubscriptionPlans: SubscriptionPlan[] = [
  {
    id: "plan-starter",
    name: "Starter",
    priceMonthly: 1500,
    currency: "NPR",
    memberLimit: 200,
    branchLimit: 1,
    features: [
      "Smart Khata fund accounting",
      "Two-person offering sign-off",
      "Member directory & family relations",
      "Attendance check-in",
      "1 branch included",
    ],
  },
  {
    id: "plan-growth",
    name: "Growth",
    priceMonthly: 4500,
    currency: "NPR",
    memberLimit: 1000,
    branchLimit: 5,
    features: [
      "Everything in Starter",
      "Up to 5 physical branches",
      "Cross-branch member transfer workflow",
      "Digital receipt voucher storage (10GB)",
      "Duty roster volunteer scheduling",
      "SMS & WhatsApp receipt alerts",
    ],
  },
  {
    id: "plan-enterprise",
    name: "Denomination Enterprise",
    priceMonthly: 12000,
    currency: "NPR",
    memberLimit: 10000,
    branchLimit: 50,
    features: [
      "Everything in Growth",
      "Unlimited branches across denomination",
      "Consolidated denomination financial reports",
      "Custom domain & white-label branding",
      "Priority SLA & dedicated onboarding",
      "Unlimited digital receipt storage",
    ],
  },
];

