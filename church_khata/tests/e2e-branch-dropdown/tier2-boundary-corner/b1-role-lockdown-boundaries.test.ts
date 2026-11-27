import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertStatus,
  startBranchTestServer,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 2 — B1: Role Lockdown & Auth Boundaries", () => {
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

  test("B1-01: BRANCH_HEAD cannot POST /api/v1/branches (403)", async () => {
    const res = await srv.branchHeadClient.post("/api/v1/branches", {
      name: `Blocked Branch ${srv.fixtures.nonce}`,
      city: "Pokhara",
    });
    assertStatus(res, 403, "BRANCH_HEAD POST");
  });

  test("B1-02: BRANCH_HEAD cannot PATCH /api/v1/branches/:branchId even on own assigned branch (403)", async () => {
    const res = await srv.branchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { name: "Self-Rename Attempt" },
    );
    assertStatus(res, 403, "BRANCH_HEAD PATCH");
  });

  test("B1-03: TREASURER cannot POST /api/v1/branches (403)", async () => {
    const res = await srv.treasurerClient.post("/api/v1/branches", {
      name: `Treasurer Blocked ${srv.fixtures.nonce}`,
      city: "Lalitpur",
    });
    assertStatus(res, 403, "TREASURER POST");
  });

  test("B1-04: TREASURER cannot PATCH /api/v1/branches/:branchId (403)", async () => {
    const res = await srv.treasurerClient.patch(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      { isActive: false },
    );
    assertStatus(res, 403, "TREASURER PATCH");
  });

  test("B1-05: MEMBER cannot POST /api/v1/branches (403)", async () => {
    const res = await srv.memberClient.post("/api/v1/branches", {
      name: `Member Blocked ${srv.fixtures.nonce}`,
      city: "Kathmandu",
    });
    assertStatus(res, 403, "MEMBER POST");
  });

  test("B1-06: MEMBER cannot PATCH /api/v1/branches/:branchId (403)", async () => {
    const res = await srv.memberClient.patch(
      `/api/v1/branches/${srv.fixtures.growthMainBranch.id}`,
      { city: "Hacked City" },
    );
    assertStatus(res, 403, "MEMBER PATCH");
  });

  test("B1-07: Spoofed x-user-role: CHURCH_HEAD header on BRANCH_HEAD/TREASURER/MEMBER session still returns 403", async () => {
    const res1 = await srv.branchHeadClient
      .withRole("CHURCH_HEAD")
      .post("/api/v1/branches", { name: "Spoof 1", city: "Kathmandu" });
    assertStatus(res1, 403, "BRANCH_HEAD spoofed CHURCH_HEAD");

    const res2 = await srv.treasurerClient
      .withRole("PASTOR")
      .patch(`/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`, {
        name: "Spoof 2",
      });
    assertStatus(res2, 403, "TREASURER spoofed PASTOR");

    const res3 = await srv.memberClient
      .withRole("ADMIN")
      .post("/api/v1/branches", { name: "Spoof 3", city: "Kathmandu" });
    assertStatus(res3, 403, "MEMBER spoofed ADMIN");
  });

  test("B1-08: CHURCH_HEAD cannot call /api/v1/admin/tenants/:id/branches even with spoofed x-user-role: SUPER_ADMIN (403)", async () => {
    const res = await srv.churchHeadClient
      .withRole("SUPER_ADMIN")
      .post(`/api/v1/admin/tenants/${srv.fixtures.tenantGrowth.id}/branches`, {
        name: "Admin Bypass Attempt",
        city: "Kathmandu",
      });
    assertStatus(res, 403, "CHURCH_HEAD blocked on admin branch endpoint");
  });

  test("B1-09: Unauthenticated requests to POST/PATCH /api/v1/branches and /api/v1/admin fail with 401/403", async () => {
    const r1 = await srv.client
      .withTenant(srv.fixtures.tenantGrowth.id)
      .withRole("CHURCH_HEAD")
      .post("/api/v1/branches", { name: "No Cookie", city: "Kathmandu" });
    assertStatus(r1, [401, 403], "unauth POST branches");

    const r2 = await srv.client
      .withTenant(srv.fixtures.tenantGrowth.id)
      .withRole("CHURCH_HEAD")
      .patch(`/api/v1/branches/${srv.fixtures.growthMainBranch.id}`, { name: "No Cookie" });
    assertStatus(r2, [401, 403], "unauth PATCH branches");

    const r3 = await srv.client.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantGrowth.id}/branches`,
      { name: "No Cookie Admin", city: "Kathmandu" },
    );
    assertStatus(r3, [401, 403], "unauth admin POST");
  });

  test("B1-10: Cross-tenant CHURCH_HEAD cannot mutate branches in another tenant (403/404)", async () => {
    const postRes = await srv.churchHeadClient
      .withTenant(srv.fixtures.tenantOther.id)
      .post("/api/v1/branches", {
        name: "Cross-tenant branch",
        city: "Biratnagar",
      });
    assertStatus(postRes, [403, 404], "cross-tenant POST");

    const patchRes = await srv.churchHeadClient
      .withTenant(srv.fixtures.tenantOther.id)
      .patch(`/api/v1/branches/${srv.fixtures.otherMainBranch.id}`, {
        name: "Cross-tenant tamper",
      });
    assertStatus(patchRes, [403, 404], "cross-tenant PATCH");
  });
});
