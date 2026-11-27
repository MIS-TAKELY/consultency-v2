import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertStatus,
  startBranchTestServer,
  type BranchRecord,
  type BranchTestServer,
  type TenantDetailRecord,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 1 — F3: Branch / छोरी मण्डली Update & Re-parenting API (PATCH)", () => {
  let srvHandle: BranchTestServer | undefined;
  let srv!: BranchTestServer;

  beforeAll(async () => {
    srvHandle = await startBranchTestServer();
    srv = srvHandle;
  }, 30_000);

  afterAll(async () => {
    if (srvHandle) {
      await srvHandle.stop();
      srvHandle = undefined;
    }
  }, 30_000);

  test("F3-01: PATCH /api/v1/branches/:branchId updates name, city, address, phone, and email", async () => {
    const res = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      {
        name: `Pokhara Updated ${srv.fixtures.nonce}`,
        city: "Kaski",
        address: "Hallan Chowk",
        phone: "+977-61-599999",
        email: `updated-pkr-${srv.fixtures.nonce}@church.org.np`,
      },
    );
    assertStatus(res, 200, "update branch fields");
    expect(res.data.name).toBe(`Pokhara Updated ${srv.fixtures.nonce}`);
    expect(res.data.city).toBe("Kaski");
    expect(res.data.address).toBe("Hallan Chowk");
    expect(res.data.phone).toBe("+977-61-599999");
  });

  test("F3-02: PATCH /api/v1/branches/:branchId attaches a top-level non-main branch as a छोरी मण्डली", async () => {
    const created = await srv.churchHeadClient.post<BranchRecord>("/api/v1/branches", {
      name: `Dhulikhel Independent ${srv.fixtures.nonce}`,
      city: "Dhulikhel",
    });
    assertStatus(created, 201);
    expect(created.data.parentBranchId).toBeNull();

    const reparented = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${created.data.id}`,
      { parentBranchId: srv.fixtures.growthMainBranch.id },
    );
    assertStatus(reparented, 200, "attach as छोरी मण्डली");
    expect(reparented.data.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
    expect(reparented.data.parentBranchName).toBe(srv.fixtures.growthMainBranch.name);
  });

  test("F3-03: PATCH /api/v1/branches/:branchId promotes a छोरी मण्डली to top-level via parentBranchId: null", async () => {
    const promoted = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      { parentBranchId: null },
    );
    assertStatus(promoted, 200, "promote to top-level");
    expect(promoted.data.parentBranchId).toBeNull();
    expect(promoted.data.parentBranchName).toBeNull();

    // Restore for subsequent test isolation
    const restored = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      { parentBranchId: srv.fixtures.growthMainBranch.id },
    );
    assertStatus(restored, 200);
  });

  test("F3-04: PATCH /api/v1/branches/:branchId re-parents a छोरी मण्डली to another top-level branch", async () => {
    const reparented = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      { parentBranchId: srv.fixtures.growthSecondaryBranch.id },
    );
    assertStatus(reparented, 200, "reparent छोरी मण्डली");
    expect(reparented.data.parentBranchId).toBe(srv.fixtures.growthSecondaryBranch.id);

    const listRes = await srv.churchHeadClient.get<BranchRecord[]>("/api/v1/branches");
    assertStatus(listRes, 200);
    const updatedChild = listRes.data.find(
      (b) => b.id === srv.fixtures.growthChoriMandaliBranch.id,
    );
    expect(updatedChild?.parentBranchId).toBe(srv.fixtures.growthSecondaryBranch.id);
  });

  test("F3-05: PATCH /api/v1/branches/:branchId toggles isActive false and back to true", async () => {
    const deactivate = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      { isActive: false },
    );
    assertStatus(deactivate, 200, "deactivate branch");
    expect(deactivate.data.isActive).toBe(false);

    const reactivate = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      { isActive: true },
    );
    assertStatus(reactivate, 200, "reactivate branch");
    expect(reactivate.data.isActive).toBe(true);
  });

  test("F3-06: PATCH /api/v1/admin/tenants/:id/branches/:branchId updates branch and records TENANT_BRANCH_UPDATED audit log", async () => {
    const newName = `Admin Updated Branch ${srv.fixtures.nonce}`;
    const res = await srv.superAdminClient.patch<BranchRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantGrowth.id}/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      {
        name: newName,
        parentBranchId: srv.fixtures.growthMainBranch.id,
      },
    );
    assertStatus(res, 200, "admin PATCH branch");
    expect(res.data.name).toBe(newName);
    expect(res.data.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);

    const detail = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantGrowth.id}`,
    );
    assertStatus(detail, 200);
    expect(
      detail.data.recentAuditLogs.some((l) => l.action === "TENANT_BRANCH_UPDATED"),
    ).toBe(true);
  });
});
