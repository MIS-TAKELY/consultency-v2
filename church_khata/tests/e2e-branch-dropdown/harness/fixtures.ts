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
  assignedBranchId: string | null;
  pin: string;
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
  parentBranchId: string | null;
}

export interface FundFixture {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  balance: number;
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
  funds: FundFixture[];
}

export interface BranchDropdownFixtures {
  nonce: string;
  superAdmin: ActorFixture;
  tenantStarter: TenantFixture;
  tenantGrowth: TenantFixture;
  tenantOther: TenantFixture;
  starterMainBranch: BranchFixture;
  growthMainBranch: BranchFixture;
  growthSecondaryBranch: BranchFixture;
  growthChoriMandaliBranch: BranchFixture;
  otherMainBranch: BranchFixture;
  growthFund: FundFixture;
  starterFund: FundFixture;
  otherFund: FundFixture;
  starterChurchHead: ActorFixture;
  churchHead: ActorFixture;
  pastor: ActorFixture;
  branchHead: ActorFixture;
  treasurer: ActorFixture;
  member: ActorFixture;
  otherPastor: ActorFixture;
}

export function createNonce(prefix = "br"): string {
  const rand = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function createBranchFixtures(
  nonce = createNonce("br"),
): BranchDropdownFixtures {
  const defaultPassword = "TestPass@2026!";

  const tenantStarterId = crypto.randomUUID();
  const tenantGrowthId = crypto.randomUUID();
  const tenantOtherId = crypto.randomUUID();

  const starterMainBranchId = crypto.randomUUID();
  const growthMainBranchId = crypto.randomUUID();
  const growthSecondaryBranchId = crypto.randomUUID();
  const growthChoriMandaliBranchId = crypto.randomUUID();
  const otherMainBranchId = crypto.randomUUID();

  const slugStarter = `starter-${nonce}`;
  const slugGrowth = `grace-${nonce}`;
  const slugOther = `zion-${nonce}`;

  const starterMainBranch: BranchFixture = {
    id: starterMainBranchId,
    organizationId: tenantStarterId,
    name: "Starter Main Sanctuary",
    code: "MAIN-01",
    city: "Kathmandu",
    address: "Thamel Marg",
    phone: `+977-9801${nonce.slice(-6).replace(/[^0-9]/g, "1").padEnd(6, "1")}`,
    email: `main.${nonce}@${slugStarter}.org.np`,
    isMainBranch: true,
    isActive: true,
    parentBranchId: null,
  };

  const growthMainBranch: BranchFixture = {
    id: growthMainBranchId,
    organizationId: tenantGrowthId,
    name: "Kathmandu Central Hall",
    code: "KTM-01",
    city: "Kathmandu",
    address: "Jawalakhel Chowk",
    phone: "+977-1-5520001",
    email: `central.${nonce}@${slugGrowth}.org.np`,
    isMainBranch: true,
    isActive: true,
    parentBranchId: null,
  };

  const growthSecondaryBranch: BranchFixture = {
    id: growthSecondaryBranchId,
    organizationId: tenantGrowthId,
    name: "Pokhara Lakeside Branch",
    code: "PKR-01",
    city: "Pokhara",
    address: "Lakeside Ward 6",
    phone: "+977-61-520002",
    email: `pokhara.${nonce}@${slugGrowth}.org.np`,
    isMainBranch: false,
    isActive: true,
    parentBranchId: null,
  };

  const growthChoriMandaliBranch: BranchFixture = {
    id: growthChoriMandaliBranchId,
    organizationId: tenantGrowthId,
    name: "Lalitpur छोरी मण्डली",
    code: "LAL-CM1",
    city: "Lalitpur",
    address: "Satdobato Ringroad",
    phone: "+977-1-5520003",
    email: `lalitpur.${nonce}@${slugGrowth}.org.np`,
    isMainBranch: false,
    isActive: true,
    parentBranchId: growthMainBranchId,
  };

  const otherMainBranch: BranchFixture = {
    id: otherMainBranchId,
    organizationId: tenantOtherId,
    name: "Zion Central Hall",
    code: "ZION-01",
    city: "Biratnagar",
    address: "Traffic Chowk",
    phone: "+977-21-520001",
    email: `main.${nonce}@${slugOther}.org.np`,
    isMainBranch: true,
    isActive: true,
    parentBranchId: null,
  };

  const growthFund: FundFixture = {
    id: crypto.randomUUID(),
    organizationId: tenantGrowthId,
    name: "General Tithes & Offerings",
    code: "GEN-01",
    balance: 100000,
  };

  const starterFund: FundFixture = {
    id: crypto.randomUUID(),
    organizationId: tenantStarterId,
    name: "Starter General Fund",
    code: "GEN-01",
    balance: 50000,
  };

  const otherFund: FundFixture = {
    id: crypto.randomUUID(),
    organizationId: tenantOtherId,
    name: "Zion General Fund",
    code: "GEN-01",
    balance: 75000,
  };

  return {
    nonce,
    superAdmin: {
      id: crypto.randomUUID(),
      name: "Platform Super Admin",
      email: `superadmin.${nonce}@churchkhata.test`,
      password: defaultPassword,
      role: "SUPER_ADMIN",
      organizationRole: "owner",
      organizationId: null,
      assignedBranchId: null,
      pin: "9999",
    },
    tenantStarter: {
      id: tenantStarterId,
      name: `Starter Fellowship ${nonce}`,
      slug: slugStarter,
      denomination: "Evangelical",
      customDomain: null,
      isNetworkHead: false,
      parentOrganizationId: null,
      subscriptionPlan: "STARTER",
      status: "ACTIVE",
      isActive: true,
      contactEmail: `head.${nonce}@${slugStarter}.org.np`,
      contactPhone: "+977-9800000101",
      city: "Kathmandu",
      country: "Nepal",
      notes: "Starter quota boundary tenant",
      branches: [starterMainBranch],
      funds: [starterFund],
    },
    tenantGrowth: {
      id: tenantGrowthId,
      name: `Grace Community Church ${nonce}`,
      slug: slugGrowth,
      denomination: "Evangelical",
      customDomain: null,
      isNetworkHead: false,
      parentOrganizationId: null,
      subscriptionPlan: "GROWTH",
      status: "ACTIVE",
      isActive: true,
      contactEmail: `head.${nonce}@${slugGrowth}.org.np`,
      contactPhone: "+977-9800000102",
      city: "Kathmandu",
      country: "Nepal",
      notes: "Primary multi-branch & छोरी मण्डली tenant",
      branches: [
        growthMainBranch,
        growthSecondaryBranch,
        growthChoriMandaliBranch,
      ],
      funds: [growthFund],
    },
    tenantOther: {
      id: tenantOtherId,
      name: `Zion Church ${nonce}`,
      slug: slugOther,
      denomination: "Baptist",
      customDomain: null,
      isNetworkHead: false,
      parentOrganizationId: null,
      subscriptionPlan: "GROWTH",
      status: "ACTIVE",
      isActive: true,
      contactEmail: `pastor.${nonce}@${slugOther}.org.np`,
      contactPhone: "+977-9800000103",
      city: "Biratnagar",
      country: "Nepal",
      notes: "Cross-tenant isolation target",
      branches: [otherMainBranch],
      funds: [otherFund],
    },
    starterMainBranch,
    growthMainBranch,
    growthSecondaryBranch,
    growthChoriMandaliBranch,
    otherMainBranch,
    growthFund,
    starterFund,
    otherFund,
    starterChurchHead: {
      id: crypto.randomUUID(),
      name: "Starter Church Head",
      email: `head.${nonce}@${slugStarter}.org.np`,
      password: defaultPassword,
      role: "CHURCH_HEAD",
      organizationRole: "owner",
      organizationId: tenantStarterId,
      assignedBranchId: starterMainBranchId,
      pin: "1111",
    },
    churchHead: {
      id: crypto.randomUUID(),
      name: "Grace Church Head",
      email: `head.${nonce}@${slugGrowth}.org.np`,
      password: defaultPassword,
      role: "CHURCH_HEAD",
      organizationRole: "admin",
      organizationId: tenantGrowthId,
      assignedBranchId: growthMainBranchId,
      pin: "2222",
    },
    pastor: {
      id: crypto.randomUUID(),
      name: "Grace Senior Pastor",
      email: `pastor.${nonce}@${slugGrowth}.org.np`,
      password: defaultPassword,
      role: "PASTOR",
      organizationRole: "owner",
      organizationId: tenantGrowthId,
      assignedBranchId: growthMainBranchId,
      pin: "3333",
    },
    branchHead: {
      id: crypto.randomUUID(),
      name: "Pokhara Branch Head",
      email: `branchhead.${nonce}@${slugGrowth}.org.np`,
      password: defaultPassword,
      role: "BRANCH_HEAD",
      organizationRole: "admin",
      organizationId: tenantGrowthId,
      assignedBranchId: growthSecondaryBranchId,
      pin: "4444",
    },
    treasurer: {
      id: crypto.randomUUID(),
      name: "Lalitpur Branch Treasurer",
      email: `treasurer.${nonce}@${slugGrowth}.org.np`,
      password: defaultPassword,
      role: "TREASURER",
      organizationRole: "admin",
      organizationId: tenantGrowthId,
      assignedBranchId: growthChoriMandaliBranchId,
      pin: "5555",
    },
    member: {
      id: crypto.randomUUID(),
      name: "Grace Member",
      email: `member.${nonce}@${slugGrowth}.org.np`,
      password: defaultPassword,
      role: "MEMBER",
      organizationRole: "member",
      organizationId: tenantGrowthId,
      assignedBranchId: growthMainBranchId,
      pin: "6666",
    },
    otherPastor: {
      id: crypto.randomUUID(),
      name: "Zion Pastor",
      email: `pastor.${nonce}@${slugOther}.org.np`,
      password: defaultPassword,
      role: "PASTOR",
      organizationRole: "owner",
      organizationId: tenantOtherId,
      assignedBranchId: otherMainBranchId,
      pin: "7777",
    },
  };
}
