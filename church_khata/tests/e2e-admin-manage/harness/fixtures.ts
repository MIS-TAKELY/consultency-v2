import type { PlanLimits, PlanTier } from "./types";

export const PLAN_LIMITS_MAP: Record<PlanTier, PlanLimits> = {
  STARTER: { maxMembers: 200, maxBranches: 1, monthlyPriceNpr: 3500 },
  GROWTH: { maxMembers: 1000, maxBranches: 5, monthlyPriceNpr: 8500 },
  ENTERPRISE: { maxMembers: 10000, maxBranches: 50, monthlyPriceNpr: 25000 },
};

export interface ActorFixture {
  id: string;
  name: string;
  email: string;
  password: string;
  role: string;
  organizationRole: string;
  organizationId: string | null;
  pin: string;
  banned?: boolean;
}

export interface BranchFixture {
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
}

export interface TenantFixture {
  id: string;
  name: string;
  slug: string;
  denomination: string;
  customDomain: string | null;
  isNetworkHead: boolean;
  parentOrganizationId: string | null;
  subscriptionPlan: PlanTier;
  status: "ACTIVE" | "SUSPENDED" | "ARCHIVED";
  isActive: boolean;
  contactEmail: string;
  contactPhone: string;
  city: string;
  country: string;
  notes: string;
  branches: BranchFixture[];
}

export interface AdminManageFixtures {
  nonce: string;
  superAdmin: ActorFixture;
  superAdminLower: ActorFixture;
  tenantA: TenantFixture;
  tenantB: TenantFixture;
  tenantHead: TenantFixture;
  pastorA: ActorFixture;
  treasurerA: ActorFixture;
  memberA: ActorFixture;
  pastorB: ActorFixture;
  churchHeadB: ActorFixture;
  memberB: ActorFixture;
  pastorHead: ActorFixture;
}

export function createNonce(prefix = "e2e"): string {
  const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createAdminFixtures(nonce = createNonce("adm")): AdminManageFixtures {
  const superAdminId = crypto.randomUUID();
  const superAdminLowerId = crypto.randomUUID();

  const tenantAId = crypto.randomUUID();
  const tenantBId = crypto.randomUUID();
  const tenantHeadId = crypto.randomUUID();

  const branchA1Id = crypto.randomUUID();
  const branchB1Id = crypto.randomUUID();
  const branchB2Id = crypto.randomUUID();
  const branchHead1Id = crypto.randomUUID();

  const slugA = `alpha-${nonce}`;
  const slugB = `beta-${nonce}`;
  const slugHead = `head-${nonce}`;

  const defaultPassword = "TestPass@2026!";

  return {
    nonce,
    superAdmin: {
      id: superAdminId,
      name: "Platform Super Admin",
      email: `superadmin.${nonce}@churchkhata.test`,
      password: defaultPassword,
      role: "SUPER_ADMIN",
      organizationRole: "owner",
      organizationId: null,
      pin: "9999",
    },
    superAdminLower: {
      id: superAdminLowerId,
      name: "Platform Ops Admin",
      email: `superadmin.lower.${nonce}@churchkhata.test`,
      password: defaultPassword,
      role: "super_admin",
      organizationRole: "owner",
      organizationId: null,
      pin: "8888",
    },
    tenantA: {
      id: tenantAId,
      name: `Alpha Grace Church ${nonce}`,
      slug: slugA,
      denomination: "Evangelical",
      customDomain: null,
      isNetworkHead: false,
      parentOrganizationId: null,
      subscriptionPlan: "STARTER",
      status: "ACTIVE",
      isActive: true,
      contactEmail: `pastor.${nonce}@${slugA}.org.np`,
      contactPhone: "+977-9800000001",
      city: "Kathmandu",
      country: "Nepal",
      notes: "Primary Alpha starter tenant",
      branches: [
        {
          id: branchA1Id,
          organizationId: tenantAId,
          name: "Alpha Main Sanctuary",
          code: "MAIN-01",
          city: "Kathmandu",
          address: "Patan Dhoka",
          phone: "+977-1-5000001",
          email: `main.${nonce}@${slugA}.org.np`,
          isMainBranch: true,
          isActive: true,
        },
      ],
    },
    tenantB: {
      id: tenantBId,
      name: `Beta Fellowship ${nonce}`,
      slug: slugB,
      denomination: "Baptist",
      customDomain: null,
      isNetworkHead: false,
      parentOrganizationId: null,
      subscriptionPlan: "GROWTH",
      status: "ACTIVE",
      isActive: true,
      contactEmail: `pastor.${nonce}@${slugB}.org.np`,
      contactPhone: "+977-9800000002",
      city: "Pokhara",
      country: "Nepal",
      notes: "Growth multi-branch tenant",
      branches: [
        {
          id: branchB1Id,
          organizationId: tenantBId,
          name: "Beta Central",
          code: "MAIN-01",
          city: "Pokhara",
          address: "Lakeside Road",
          phone: "+977-61-5000001",
          email: `central.${nonce}@${slugB}.org.np`,
          isMainBranch: true,
          isActive: true,
        },
        {
          id: branchB2Id,
          organizationId: tenantBId,
          name: "Beta East Outreach",
          code: "BR-02",
          city: "Chitwan",
          address: "Narayangarh",
          phone: "+977-56-5000002",
          email: `east.${nonce}@${slugB}.org.np`,
          isMainBranch: false,
          isActive: true,
        },
      ],
    },
    tenantHead: {
      id: tenantHeadId,
      name: `Umbrella Network HQ ${nonce}`,
      slug: slugHead,
      denomination: "Reformed Network",
      customDomain: null,
      isNetworkHead: true,
      parentOrganizationId: null,
      subscriptionPlan: "ENTERPRISE",
      status: "ACTIVE",
      isActive: true,
      contactEmail: `head.${nonce}@${slugHead}.org.np`,
      contactPhone: "+977-9800000003",
      city: "Lalitpur",
      country: "Nepal",
      notes: "Network head organization",
      branches: [
        {
          id: branchHead1Id,
          organizationId: tenantHeadId,
          name: "HQ Sanctuary",
          code: "HQ-01",
          city: "Lalitpur",
          address: "Jawalakhel",
          phone: "+977-1-5000003",
          email: `hq.${nonce}@${slugHead}.org.np`,
          isMainBranch: true,
          isActive: true,
        },
      ],
    },
    pastorA: {
      id: crypto.randomUUID(),
      name: "Pastor Alpha",
      email: `pastor.${nonce}@${slugA}.org.np`,
      password: defaultPassword,
      role: "PASTOR",
      organizationRole: "owner",
      organizationId: tenantAId,
      pin: "1234",
    },
    treasurerA: {
      id: crypto.randomUUID(),
      name: "Treasurer Alpha",
      email: `treasurer.${nonce}@${slugA}.org.np`,
      password: defaultPassword,
      role: "TREASURER",
      organizationRole: "admin",
      organizationId: tenantAId,
      pin: "2345",
    },
    memberA: {
      id: crypto.randomUUID(),
      name: "Member Alpha",
      email: `member.${nonce}@${slugA}.org.np`,
      password: defaultPassword,
      role: "MEMBER",
      organizationRole: "member",
      organizationId: tenantAId,
      pin: "3456",
    },
    pastorB: {
      id: crypto.randomUUID(),
      name: "Pastor Beta",
      email: `pastor.${nonce}@${slugB}.org.np`,
      password: defaultPassword,
      role: "PASTOR",
      organizationRole: "owner",
      organizationId: tenantBId,
      pin: "4567",
    },
    churchHeadB: {
      id: crypto.randomUUID(),
      name: "Church Head Beta",
      email: `head.${nonce}@${slugB}.org.np`,
      password: defaultPassword,
      role: "CHURCH_HEAD",
      organizationRole: "admin",
      organizationId: tenantBId,
      pin: "5678",
    },
    memberB: {
      id: crypto.randomUUID(),
      name: "Member Beta",
      email: `member.${nonce}@${slugB}.org.np`,
      password: defaultPassword,
      role: "MEMBER",
      organizationRole: "member",
      organizationId: tenantBId,
      pin: "6789",
    },
    pastorHead: {
      id: crypto.randomUUID(),
      name: "Network Overseer",
      email: `head.${nonce}@${slugHead}.org.np`,
      password: defaultPassword,
      role: "PASTOR",
      organizationRole: "owner",
      organizationId: tenantHeadId,
      pin: "7890",
    },
  };
}
