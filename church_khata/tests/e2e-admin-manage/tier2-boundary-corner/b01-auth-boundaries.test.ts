import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { assertStatus, startAdminTestServer, type AdminTestServer } from "../harness";

describe("Tier 2 — B01: Super Admin Auth Boundaries & Escalation", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F01-01: Unauthenticated requests to GET /tenants and POST /password-reset return 401", async () => {
    const listRes = await srv.client.get("/api/v1/admin/tenants");
    assertStatus(listRes, 401, "unauthenticated GET /tenants");

    const resetRes = await srv.client.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorA.id },
    );
    assertStatus(resetRes, 401, "unauthenticated POST /password-reset");
  });

  test("T2-F01-02: Forged or tampered better-auth.session_token cookie returns 401", async () => {
    const forgedClient = srv.client.withCookie(
      "better-auth.session_token=forged-tampered-token-xyz",
    );
    const res = await forgedClient.get("/api/v1/admin/tenants");
    assertStatus(res, 401, "forged session token");
  });

  test("T2-F01-03: Authenticated tenant PASTOR or CHURCH_HEAD calling /api/v1/admin/* receives 403 Forbidden", async () => {
    const pastorRes = await srv.pastorAClient.get("/api/v1/admin/tenants");
    assertStatus(pastorRes, 403, "PASTOR rejected");

    const { cookie: churchHeadCookie } = await srv.client.signIn(
      srv.fixtures.churchHeadB.email,
      srv.fixtures.churchHeadB.password,
      { "x-tenant-slug": srv.fixtures.tenantB.slug },
    );
    expect(churchHeadCookie).toBeTruthy();

    const headRes = await srv.client
      .withCookie(churchHeadCookie!)
      .patch(`/api/v1/admin/tenants/${srv.fixtures.tenantB.id}/plan`, {
        plan: "ENTERPRISE",
      });
    assertStatus(headRes, 403, "CHURCH_HEAD rejected");
  });

  test("T2-F01-04: Authenticated TREASURER and MEMBER calling /api/v1/admin/* receive 403 Forbidden", async () => {
    const treasurerRes = await srv.treasurerAClient.get(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(treasurerRes, 403, "TREASURER rejected");

    const memberRes = await srv.memberAClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/revoke-sessions`,
    );
    assertStatus(memberRes, 403, "MEMBER rejected");
  });

  test("T2-F01-05: Spoofed x-user-role: SUPER_ADMIN and x-tenant-id headers without valid session never grant access", async () => {
    const spoofedAnon = srv.client.withHeaders({
      "x-user-role": "SUPER_ADMIN",
      "x-tenant-id": srv.fixtures.tenantA.id,
      "x-tenant-slug": srv.fixtures.tenantA.slug,
    });
    const anonRes = await spoofedAnon.get("/api/v1/admin/tenants");
    assertStatus(anonRes, 401, "spoofed header anon");

    const spoofedPastor = srv.pastorAClient.withHeaders({
      "x-user-role": "SUPER_ADMIN",
    });
    const pastorRes = await spoofedPastor.get("/api/v1/admin/tenants");
    assertStatus(pastorRes, 403, "spoofed header pastor");
  });
});
