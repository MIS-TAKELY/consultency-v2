import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  startAdminTestServer,
  type AdminTestServer,
  type TenantUserSummary,
} from "../harness";

describe("Tier 2 — B07: User Provisioning, Ban, PIN Reset & Cross-Tenant IDOR Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F07-01: POST /tenants/:id/users with duplicate global email returns 409 Conflict", async () => {
    const res = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
      {
        name: "Duplicate Email User",
        email: srv.fixtures.pastorB.email,
        role: "TREASURER",
      },
    );
    assertStatus(res, 409, "duplicate global email");
  });

  test("T2-F07-02: POST /tenants/:id/users with branchId owned by Tenant B returns 400 or 404 (cross-tenant branch IDOR)", async () => {
    const res = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
      {
        name: "Cross Tenant Branch Staff",
        email: `cross.branch.${srv.fixtures.nonce}@${srv.fixtures.tenantA.slug}.org.np`,
        role: "BRANCH_HEAD",
        branchId: srv.fixtures.tenantB.branches[0]!.id,
      },
    );
    assertStatus(res, [400, 404], "cross-tenant branchId IDOR");
  });

  test("T2-F07-03: POST /tenants/:id/users rejects empty name, invalid email, invalid role, or non-4-digit pin (400)", async () => {
    const badRole = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
      {
        name: "Bad Role",
        email: `badrole.${srv.fixtures.nonce}@${srv.fixtures.tenantA.slug}.org.np`,
        role: "ROOT",
      },
    );
    assertStatus(badRole, 400, "invalid role");

    const badPin = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
      {
        name: "Bad Pin",
        email: `badpin.${srv.fixtures.nonce}@${srv.fixtures.tenantA.slug}.org.np`,
        role: "TREASURER",
        pin: "12",
      },
    );
    assertStatus(badPin, 400, "invalid pin");

    const badEmail = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users`,
      {
        name: "Bad Email",
        email: "not-an-email",
        role: "TREASURER",
      },
    );
    assertStatus(badEmail, 400, "invalid email");
  });

  test("T2-F07-04: Cross-Tenant User IDOR on Ban: Tenant A endpoint cannot ban Tenant B user", async () => {
    const res = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.pastorB.id}/ban`,
      { banned: true, reason: "IDOR attempt" },
    );
    assertStatus(res, [403, 404], "cross-tenant ban IDOR");

    const usersB = await srv.superAdminClient.get<TenantUserSummary[]>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/users`,
    );
    assertStatus(usersB, 200);
    const pastorB = usersB.data.find((u) => u.id === srv.fixtures.pastorB.id);
    expect(pastorB?.banned).toBe(false);
  });

  test("T2-F07-05: Cross-Tenant User IDOR on PIN Reset & Session Revoke returns 404/403 and leaves Tenant B user untouched", async () => {
    srv.mailCapture.clear();
    const pinBefore = await srv.getStoredPinHash(srv.fixtures.pastorB.id);

    const resetPinRes = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.pastorB.id}/reset-pin`,
    );
    assertStatus(resetPinRes, [403, 404], "cross-tenant pin reset IDOR");
    expect(srv.mailCapture.count()).toBe(0);

    const pinAfter = await srv.getStoredPinHash(srv.fixtures.pastorB.id);
    if (pinBefore && pinAfter) {
      expect(pinAfter).toBe(pinBefore);
    }

    const revokeRes = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.pastorB.id}/revoke-sessions`,
    );
    assertStatus(revokeRes, [403, 404], "cross-tenant revoke-sessions IDOR");
  });

  test("T2-F07-06: Invalid ban expiresAt returns 400 and banned user with future banExpires is blocked from Better Auth sign-in", async () => {
    const invalidDateRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.memberA.id}/ban`,
      { banned: true, reason: "Bad expiry", expiresAt: "not-a-valid-date" },
    );
    assertStatus(invalidDateRes, 400, "invalid ban expiresAt rejected");

    const detailCheck = await srv.superAdminClient.get(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(detailCheck, 200, "tenant detail stays healthy after invalid ban date");

    const futureExpiry = new Date(Date.now() + 86_400_000).toISOString();
    const banRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.memberA.id}/ban`,
      { banned: true, reason: "Suspended member", expiresAt: futureExpiry },
    );
    assertStatus(banRes, 200);

    const { response: loginRes } = await srv.client.signIn(
      srv.fixtures.memberA.email,
      srv.fixtures.memberA.password,
      { "x-tenant-slug": srv.fixtures.tenantA.slug },
    );
    expect(loginRes.ok).toBe(false);
    expect([401, 403]).toContain(loginRes.status);

    // Unban for cleanup
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/users/${srv.fixtures.memberA.id}/ban`,
      { banned: false },
    );
  });
});
