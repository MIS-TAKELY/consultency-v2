import { describe, expect, test } from "bun:test";
import {
  TenantEntity,
  BranchEntity,
  UserEntity,
  MemberEntity,
  FamilyRelationEntity,
  FundEntity,
  AccountEntity,
  JournalEntryEntity,
  TransferRequestEntity,
} from "../src";

describe("Database Entities", () => {
  test("entities export correct table mappings", () => {
    expect(TenantEntity).toBeDefined();
    expect(BranchEntity).toBeDefined();
    expect(UserEntity).toBeDefined();
    expect(MemberEntity).toBeDefined();
    expect(FamilyRelationEntity).toBeDefined();
    expect(FundEntity).toBeDefined();
    expect(AccountEntity).toBeDefined();
    expect(JournalEntryEntity).toBeDefined();
    expect(TransferRequestEntity).toBeDefined();
  });

  test("TenantEntity defaults to hidden umbrella visibility and null parent organization", () => {
    const tenant = new TenantEntity();
    expect(tenant.umbrellaVisibility).toBe(false);
    expect(tenant.umbrellaVisibleFields).toEqual({});
    expect(tenant.parentOrganizationId).toBeNull();
    expect(tenant.isNetworkHead).toBe(false);
    expect(tenant.customDomain).toBeNull();
    expect(tenant.isActive).toBe(true);
    expect(tenant.subscriptionPlan).toBe("STARTER");

    // Mutation test
    tenant.umbrellaVisibility = true;
    tenant.umbrellaVisibleFields = { city: true, phone: false };
    tenant.parentOrganizationId = "11111111-1111-1111-1111-111111111111";
    tenant.isNetworkHead = true;
    expect(tenant.umbrellaVisibility).toBe(true);
    expect(tenant.umbrellaVisibleFields.city).toBe(true);
    expect(tenant.parentOrganizationId).toBe("11111111-1111-1111-1111-111111111111");
  });

  test("BranchEntity defaults to hidden umbrella visibility", () => {
    const branch = new BranchEntity();
    expect(branch.umbrellaVisibility).toBe(false);
    expect(branch.umbrellaVisibleFields).toEqual({});
    expect(branch.isMainBranch).toBe(false);
    expect(branch.isActive).toBe(true);

    // Mutation test
    branch.umbrellaVisibility = true;
    branch.umbrellaVisibleFields = { address: true, phone: true };
    expect(branch.umbrellaVisibility).toBe(true);
    expect(branch.umbrellaVisibleFields.address).toBe(true);
  });

  test("MemberEntity defaults to hidden umbrella visibility", () => {
    const member = new MemberEntity();
    expect(member.umbrellaVisibility).toBe(false);
    expect(member.umbrellaVisibleFields).toEqual({});
    expect(member.status).toBe("ACTIVE");

    // Mutation test
    member.umbrellaVisibility = true;
    member.umbrellaVisibleFields = { phone: false, email: true };
    expect(member.umbrellaVisibility).toBe(true);
    expect(member.umbrellaVisibleFields.email).toBe(true);
  });
});
