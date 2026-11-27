import { afterAll, beforeAll, describe, test } from "bun:test";
import { assertStatus, startAdminTestServer, type AdminTestServer } from "../harness";

describe("Tier 2 — B04: Tenant Profile, Slug Uniqueness & Network Cycle Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F04-01: Duplicate slug owned by Tenant B in PATCH /tenants/:id returns 409 Conflict", async () => {
    const res = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { slug: srv.fixtures.tenantB.slug },
    );
    assertStatus(res, 409, "duplicate slug");
  });

  test("T2-F04-02: Whitespace name, invalid contactEmail, or invalid slug format returns 400 Bad Request", async () => {
    const emptyName = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { name: "   " },
    );
    assertStatus(emptyName, 400, "whitespace name");

    const badEmail = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { contactEmail: "invalid-email" },
    );
    assertStatus(badEmail, 400, "invalid contactEmail");

    const badSlug = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { slug: "Bad Slug!" },
    );
    assertStatus(badSlug, 400, "invalid slug");
  });

  test("T2-F04-03: Self-parenting (parentOrganizationId === id) returns 400 Bad Request", async () => {
    const res = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { parentOrganizationId: srv.fixtures.tenantA.id },
    );
    assertStatus(res, 400, "self-parenting");
  });

  test("T2-F04-04: Circular network hierarchy (A.parent = B, then B.parent = A) returns 400 Bad Request", async () => {
    const step1 = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { parentOrganizationId: srv.fixtures.tenantB.id },
    );
    assertStatus(step1, 200, "set A parent to B");

    const step2 = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
      { parentOrganizationId: srv.fixtures.tenantA.id },
    );
    assertStatus(step2, 400, "cycle rejected");

    // Clean up parent link
    await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { parentOrganizationId: null },
    );
  });

  test("T2-F04-05: Non-existent parentOrganizationId returns 404 and negative limit overrides return 400", async () => {
    const missingParent = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { parentOrganizationId: crypto.randomUUID() },
    );
    assertStatus(missingParent, 404, "missing parent org");

    const negMemberLimit = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { memberLimitOverride: -1 },
    );
    assertStatus(negMemberLimit, 400, "negative memberLimitOverride");

    const negBranchLimit = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { branchLimitOverride: -2 },
    );
    assertStatus(negBranchLimit, 400, "negative branchLimitOverride");
  });
});
