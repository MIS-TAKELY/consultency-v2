import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  M2_ARTIFACT_PATHS,
  renderRepoPageToHtml,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  withTempEnv,
  type AdminTestServer,
  type TenantDetailRecord,
} from "../harness";

describe("Tier 1 — F04: Edit Tenant Profile, Domain & Plan Overrides", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T1-F04-01: PATCH /tenants/:id updates name, denomination, contactEmail/Phone, city, country, notes", async () => {
    const newName = `Alpha Updated ${srv.fixtures.nonce}`;
    const res = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      {
        name: newName,
        denomination: "Presbyterian",
        contactEmail: `updated.${srv.fixtures.nonce}@alpha.org.np`,
        contactPhone: "+977-9811112222",
        city: "Bhaktapur",
        country: "Nepal",
        notes: "Updated via Super Admin E2E",
      },
    );
    assertStatus(res, 200, "T1-F04-01");
    expect(res.data.name).toBe(newName);
    expect(res.data.denomination).toBe("Presbyterian");
    expect(res.data.contactEmail).toBe(`updated.${srv.fixtures.nonce}@alpha.org.np`);
    expect(res.data.contactPhone).toBe("+977-9811112222");
    expect(res.data.city).toBe("Bhaktapur");
    expect(res.data.country).toBe("Nepal");
    expect(res.data.notes).toBe("Updated via Super Admin E2E");
  });

  test("T1-F04-02: PATCH /tenants/:id updates slug (to unused slug) and customDomain and persists on GET", async () => {
    const nextSlug = `alpha-renamed-${srv.fixtures.nonce}`;
    const res = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      {
        slug: nextSlug,
        customDomain: "alpha.church.np",
      },
    );
    assertStatus(res, 200, "T1-F04-02");
    expect(res.data.slug).toBe(nextSlug);
    expect(res.data.customDomain).toBe("alpha.church.np");

    const getRes = await srv.superAdminClient.get<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
    );
    assertStatus(getRes, 200);
    expect(getRes.data.slug).toBe(nextSlug);
    expect(getRes.data.customDomain).toBe("alpha.church.np");
  });

  test("T1-F04-03: PATCH /tenants/:id updates memberLimitOverride, branchLimitOverride, trialEndsAt, subscriptionEndsAt", async () => {
    const trialEndsAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
    const subscriptionEndsAt = new Date(Date.now() + 365 * 86_400_000).toISOString();

    const res = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      {
        memberLimitOverride: 550,
        branchLimitOverride: 4,
        trialEndsAt,
        subscriptionEndsAt,
      },
    );
    assertStatus(res, 200, "T1-F04-03");
    expect(res.data.memberLimitOverride).toBe(550);
    expect(res.data.branchLimitOverride).toBe(4);
    expect(res.data.trialEndsAt).toBeTruthy();
    expect(res.data.subscriptionEndsAt).toBeTruthy();
  });

  test("T1-F04-04: PATCH /tenants/:id links tenant to valid non-cyclic parentOrganizationId", async () => {
    const res = await srv.superAdminClient.patch<TenantDetailRecord>(
      `/api/v1/admin/tenants/${srv.fixtures.tenantB.id}`,
      {
        isNetworkHead: false,
        parentOrganizationId: srv.fixtures.tenantHead.id,
      },
    );
    assertStatus(res, 200, "T1-F04-04");
    expect(res.data.isNetworkHead).toBe(false);
    expect(res.data.parentOrganizationId).toBe(srv.fixtures.tenantHead.id);
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F04-05: /tenants/[id] Overview profile form renders editable church profile inputs",
    async () => {
      const html = await withTempEnv({ NEXT_PUBLIC_USE_MOCK: "true" }, () =>
        renderRepoPageToHtml(M2_ARTIFACT_PATHS.tenantDetailPage, {
          params: { id: srv.fixtures.tenantA.id },
        }),
      );
      expect(html.toLowerCase()).toContain("custom domain");
      expect(html.toLowerCase()).toContain("save");
    },
  );
});
