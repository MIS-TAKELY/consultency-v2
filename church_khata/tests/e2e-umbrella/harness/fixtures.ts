/**
 * Deterministic Seed Fixtures and Dynamic Generators for E2E Umbrella Tests
 */

export interface TestOrganization {
  id: string;
  name: string;
  slug: string;
  city?: string;
  address?: string;
  phone?: string;
  email?: string;
  isNetworkHead: boolean;
  parentOrganizationId: string | null;
  umbrellaVisibility: boolean;
  umbrellaVisibleFields: Record<string, boolean>;
  isActive?: boolean;
}

export interface TestMember {
  id: string;
  organizationId: string;
  branchId: string;
  branchName: string;
  fullName: string;
  phone?: string;
  email?: string;
  address?: string;
  churchRole?: string;
  baptismStatus?: string;
  givingTotal?: number;
  pastoralNotes?: string;
  memberStatus?: string;
  umbrellaVisibility: boolean;
  umbrellaVisibleFields: Record<string, boolean>;
}

export interface TestFund {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  currentBalance: number;
}

export interface TestVoucher {
  id: string;
  organizationId: string;
  voucherNo: string;
  fundId: string;
  type: "OFFERING" | "EXPENSE" | "GENERAL";
  amount: number;
  date: string;
  description?: string;
}

export interface DefaultFixtures {
  headA: TestOrganization;
  branchA1: TestOrganization;
  branchA2: TestOrganization;
  branchA3: TestOrganization;
  headB: TestOrganization;
  branchB1: TestOrganization;
  standaloneGamma: TestOrganization;
  members: Record<string, TestMember>;
  funds: Record<string, TestFund>;
  vouchers: Record<string, TestVoucher>;
}

export function getDefaultFixtures(): DefaultFixtures {
  // Umbrella A
  const headA: TestOrganization = {
    id: "00000000-0000-0000-0001-000000000001",
    name: "Grace Community Central",
    slug: "grace-head",
    city: "Kathmandu Central",
    address: "Central Square 1",
    phone: "+977-1-4100000",
    email: "central@grace.org",
    isNetworkHead: true,
    parentOrganizationId: null,
    umbrellaVisibility: true,
    umbrellaVisibleFields: { city: true, phone: true },
    isActive: true,
  };

  const branchA1: TestOrganization = {
    id: "00000000-0000-0000-0001-000000000002",
    name: "Grace Kathmandu",
    slug: "grace-ktm",
    city: "Kathmandu",
    address: "Thamel 10",
    phone: "+977-1-4200000",
    email: "ktm@grace.org",
    isNetworkHead: false,
    parentOrganizationId: headA.id,
    umbrellaVisibility: true,
    umbrellaVisibleFields: { city: true, phone: true },
    isActive: true,
  };

  const branchA2: TestOrganization = {
    id: "00000000-0000-0000-0001-000000000003",
    name: "Grace Lalitpur",
    slug: "grace-lalitpur",
    city: "Lalitpur",
    address: "Pulchowk 4",
    phone: "+977-1-5500000",
    email: "lalitpur@grace.org",
    isNetworkHead: false,
    parentOrganizationId: headA.id,
    umbrellaVisibility: true,
    umbrellaVisibleFields: { address: true, email: true },
    isActive: true,
  };

  const branchA3: TestOrganization = {
    id: "00000000-0000-0000-0001-000000000004",
    name: "Grace Bhaktapur",
    slug: "grace-bhaktapur",
    city: "Bhaktapur",
    address: "Durbar Marg 12",
    phone: "+977-1-6600000",
    email: "bhaktapur@grace.org",
    isNetworkHead: false,
    parentOrganizationId: headA.id,
    umbrellaVisibility: false,
    umbrellaVisibleFields: {},
    isActive: true,
  };

  // Umbrella B
  const headB: TestOrganization = {
    id: "00000000-0000-0000-0002-000000000001",
    name: "Bethel Assembly Central",
    slug: "bethel-head",
    city: "Pokhara Lakeside",
    address: "Lakeside 6",
    phone: "+977-61-520000",
    email: "central@bethel.org",
    isNetworkHead: true,
    parentOrganizationId: null,
    umbrellaVisibility: true,
    umbrellaVisibleFields: { city: true },
    isActive: true,
  };

  const branchB1: TestOrganization = {
    id: "00000000-0000-0000-0002-000000000002",
    name: "Bethel Pokhara",
    slug: "bethel-pokhara",
    city: "Pokhara",
    address: "Lakeside Gate 2",
    phone: "+977-61-521111",
    email: "pokhara@bethel.org",
    isNetworkHead: false,
    parentOrganizationId: headB.id,
    umbrellaVisibility: true,
    umbrellaVisibleFields: { city: true },
    isActive: true,
  };

  // Standalone / Unlinked Church
  const standaloneGamma: TestOrganization = {
    id: "00000000-0000-0000-0003-000000000001",
    name: "Sachin Community Church",
    slug: "sachin-independent",
    city: "Dharan",
    address: "Bhanu Chowk 3",
    phone: "+977-25-520000",
    email: "contact@sachin.org",
    isNetworkHead: false,
    parentOrganizationId: null,
    umbrellaVisibility: true,
    umbrellaVisibleFields: { city: true },
    isActive: true,
  };

  // Members
  const memberA1_1: TestMember = {
    id: "00000000-0000-0000-0001-000000000011",
    organizationId: branchA1.id,
    branchId: branchA1.id,
    branchName: branchA1.name,
    fullName: "David Thapa",
    phone: "+977-9841234567",
    email: "david@gmail.com",
    address: "Kathmandu",
    churchRole: "Worship Leader",
    baptismStatus: "Baptized 2020",
    givingTotal: 120000,
    pastoralNotes: "Confidential pastoral note for David",
    memberStatus: "ACTIVE",
    umbrellaVisibility: true,
    umbrellaVisibleFields: { churchRole: true },
  };

  const memberA1_2: TestMember = {
    id: "00000000-0000-0000-0001-000000000012",
    organizationId: branchA1.id,
    branchId: branchA1.id,
    branchName: branchA1.name,
    fullName: "Sarah Rai",
    phone: "+977-9841999999",
    email: "sarah@gmail.com",
    address: "Patan",
    churchRole: "Pastor",
    baptismStatus: "Baptized 2015",
    givingTotal: 250000,
    pastoralNotes: "Confidential pastoral note for Sarah",
    memberStatus: "ACTIVE",
    umbrellaVisibility: false,
    umbrellaVisibleFields: {},
  };

  const memberB1_1: TestMember = {
    id: "00000000-0000-0000-0002-000000000011",
    organizationId: branchB1.id,
    branchId: branchB1.id,
    branchName: branchB1.name,
    fullName: "John Gurung",
    phone: "+977-9846000000",
    email: "john@bethel.org",
    address: "Pokhara",
    churchRole: "Elder",
    baptismStatus: "Baptized 2010",
    givingTotal: 300000,
    pastoralNotes: "Confidential pastoral note for John",
    memberStatus: "ACTIVE",
    umbrellaVisibility: true,
    umbrellaVisibleFields: { phone: true, churchRole: true },
  };

  // Funds
  const fundHeadA: TestFund = {
    id: "00000000-0000-0000-0001-000000000021",
    organizationId: headA.id,
    name: "Head General Fund",
    code: "fund-head-gen",
    currentBalance: 10000.0,
  };

  const fundA1: TestFund = {
    id: "00000000-0000-0000-0001-000000000022",
    organizationId: branchA1.id,
    name: "General Operating Fund",
    code: "fund-gen",
    currentBalance: 50000.0,
  };

  const fundA2: TestFund = {
    id: "00000000-0000-0000-0001-000000000023",
    organizationId: branchA2.id,
    name: "Lalitpur Operating Fund",
    code: "fund-lalitpur-gen",
    currentBalance: 35000.0,
  };

  const fundA3: TestFund = {
    id: "00000000-0000-0000-0001-000000000024",
    organizationId: branchA3.id,
    name: "Bhaktapur Operating Fund",
    code: "fund-bhaktapur-gen",
    currentBalance: 15000.0,
  };

  const fundB1: TestFund = {
    id: "00000000-0000-0000-0002-000000000021",
    organizationId: branchB1.id,
    name: "Bethel General Fund",
    code: "fund-bethel-gen",
    currentBalance: 20000.0,
  };

  const fundGamma: TestFund = {
    id: "00000000-0000-0000-0003-000000000021",
    organizationId: standaloneGamma.id,
    name: "Dharan Operating Fund",
    code: "fund-dharan-gen",
    currentBalance: 25000.0,
  };

  // Vouchers
  const voucherA1_1: TestVoucher = {
    id: "00000000-0000-0000-0001-000000000031",
    organizationId: branchA1.id,
    voucherNo: "VCH-A1-100",
    fundId: fundA1.id,
    type: "OFFERING",
    amount: 50000.0,
    date: "2026-11-20",
    description: "Weekly offering",
  };

  const voucherSecret: TestVoucher = {
    id: "v-secret-999",
    organizationId: branchA1.id,
    voucherNo: "VCH-SECRET-999",
    fundId: fundA1.id,
    type: "EXPENSE",
    amount: 15000.0,
    date: "2026-11-21",
    description: "Confidential operational expense",
  };

  return {
    headA,
    branchA1,
    branchA2,
    branchA3,
    headB,
    branchB1,
    standaloneGamma,
    members: {
      memberA1_1,
      memberA1_2,
      memberB1_1,
    },
    funds: {
      fundHeadA,
      fundA1,
      fundA2,
      fundA3,
      fundB1,
      fundGamma,
    },
    vouchers: {
      voucherA1_1,
      voucherSecret,
    },
  };
}

export function createBranchPayload(overrides?: Record<string, any>) {
  const nonce = Math.random().toString(36).substring(2, 8);
  return {
    name: `Branch Test ${nonce}`,
    location: `City ${nonce}`,
    ...overrides,
  };
}

export function createMemberPayload(overrides?: Record<string, any>) {
  const nonce = Math.random().toString(36).substring(2, 8);
  return {
    fullName: `Test Member ${nonce}`,
    email: `member-${nonce}@test.org`,
    phone: `+977-980000${nonce.substring(0, 4)}`,
    address: `Street ${nonce}`,
    churchRole: "Member",
    ...overrides,
  };
}

export function createOfferingPayload(fundId: string, amount: number = 1000, overrides?: Record<string, any>) {
  return {
    fundId,
    amount,
    date: new Date().toISOString().split("T")[0],
    description: "Offering contribution",
    ...overrides,
  };
}

export function createExpensePayload(fundId: string, amount: number = 500, overrides?: Record<string, any>) {
  return {
    fundId,
    amount,
    date: new Date().toISOString().split("T")[0],
    description: "Local utility payment",
    ...overrides,
  };
}
