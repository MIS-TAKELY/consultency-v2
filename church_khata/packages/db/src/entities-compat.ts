/**
 * Backward compatibility entity classes for tests and repositories.
 * Plain TypeScript classes that mirror the schema without TypeORM runtime decorator overhead.
 */

export class TenantEntity {
  id: string = "";
  name: string = "";
  slug: string = "";
  denomination: string | null = null;
  subscriptionPlan: string = "STARTER";
  isActive: boolean = true;
  parentOrganizationId: string | null = null;
  isNetworkHead: boolean = false;
  customDomain: string | null = null;
  umbrellaVisibility: boolean = false;
  umbrellaVisibleFields: Record<string, boolean> = {};
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

export class BranchEntity {
  id: string = "";
  tenantId: string = "";
  name: string = "";
  code: string = "";
  city: string = "";
  address: string | null = null;
  phone: string | null = null;
  email: string | null = null;
  isMainBranch: boolean = false;
  isActive: boolean = true;
  umbrellaVisibility: boolean = false;
  umbrellaVisibleFields: Record<string, boolean> = {};
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

export class UserEntity {
  id: string = "";
  tenantId: string = "";
  branchId: string | null = null;
  name: string = "";
  email: string = "";
  role: string = "BRANCH_HEAD";
  pinHash: string = "";
  isActive: boolean = true;
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

export class MemberEntity {
  id: string = "";
  tenantId: string = "";
  homeBranchId: string = "";
  currentBranchId: string = "";
  memberCode: string = "";
  firstName: string = "";
  lastName: string = "";
  phone: string = "";
  email: string | null = null;
  status: string = "ACTIVE";
  umbrellaVisibility: boolean = false;
  umbrellaVisibleFields: Record<string, boolean> = {};
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

export class FamilyRelationEntity {
  id: string = "";
  tenantId: string = "";
  primaryMemberId: string = "";
  relatedMemberId: string = "";
  relationshipType: string = "";
  createdAt: Date = new Date();
}

export class FundEntity {
  id: string = "";
  tenantId: string = "";
  branchId: string | null = null;
  name: string = "";
  code: string = "";
  type: string = "UNRESTRICTED";
  description: string | null = null;
  currentBalance: number = 0;
  budgetAmount: number = 0;
  isActive: boolean = true;
  color?: string;
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

export class AccountEntity {
  id: string = "";
  tenantId: string = "";
  branchId: string = "";
  fundId: string = "";
  name: string = "";
  code: string = "";
  category: string = "";
  type: string = "";
  balance: number = 0;
  isActive: boolean = true;
  createdAt: Date = new Date();
  updatedAt: Date = new Date();
}

export class JournalEntryEntity {
  id: string = "";
  tenantId: string = "";
  voucherNumber: string = "";
  date: Date = new Date();
  memo: string = "";
  fiscalYear: string = "";
  counter1UserId: string = "";
  counter2UserId: string = "";
  status: string = "POSTED";
  createdAt: Date = new Date();
}

export class TransferRequestEntity {
  id: string = "";
  tenantId: string = "";
  memberId: string = "";
  originBranchId: string = "";
  destinationBranchId: string = "";
  status: string = "PENDING";
  createdAt: Date = new Date();
}

export class ServiceAttendanceEntity {
  id: string = "";
  tenantId: string = "";
  branchId: string = "";
  serviceDate: Date = new Date();
  serviceName: string = "";
  adultCount: number = 0;
  childCount: number = 0;
  totalCount: number = 0;
  createdAt: Date = new Date();
}

export class DutyRosterEntity {
  id: string = "";
  tenantId: string = "";
  branchId: string = "";
  memberId: string = "";
  role: string = "";
  date: Date = new Date();
  status: string = "ASSIGNED";
  createdAt: Date = new Date();
}

