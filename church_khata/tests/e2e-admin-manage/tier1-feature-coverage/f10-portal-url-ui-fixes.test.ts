import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  assertStatus,
  M2_ARTIFACT_PATHS,
  readRepoFile,
  renderRepoPageToHtml,
  repoFileExists,
  resolveTenantPortalUrlHelper,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  withTempEnv,
  type AdminTestServer,
} from "../harness";

describe("Tier 1 — F10: Portal URL Helper, Drawer Replacement & UI Bug Fixes", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F10-01: getTenantPortalUrl(slug, customDomain) resolves customDomain HTTPS URL and env-aware subdomain fallback",
    async () => {
      const getTenantPortalUrl = await resolveTenantPortalUrlHelper();
      expect(typeof getTenantPortalUrl).toBe("function");

      expect(getTenantPortalUrl("grace", "portal.grace.np")).toBe(
        "https://portal.grace.np/login",
      );

      await withTempEnv({ NEXT_PUBLIC_ROOT_DOMAIN: "churchkhata.org" }, () => {
        expect(getTenantPortalUrl("grace")).toBe(
          "https://grace.churchkhata.org/login",
        );
      });

      await withTempEnv({ NEXT_PUBLIC_ROOT_DOMAIN: undefined }, () => {
        expect(getTenantPortalUrl("grace")).toBe(
          "http://grace.localhost:3002/login",
        );
      });
    },
  );

  test("T1-F10-02: MailService password reset & staff emails use customDomain portal URL rather than hardcoded localhost:3002", async () => {
    const customDomain = `portal.${srv.fixtures.nonce}.church.np`;
    const patchRes = await srv.superAdminClient.patch(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}`,
      { customDomain },
    );
    assertStatus(patchRes, 200);

    srv.mailCapture.clear();
    const resetRes = await srv.superAdminClient.post(
      `/api/v1/admin/tenants/${srv.fixtures.tenantA.id}/password-reset`,
      { userId: srv.fixtures.pastorA.id, mode: "reset_link" },
    );
    assertStatus(resetRes, [200, 201]);

    const captured = srv.mailCapture.getLast();
    expect(captured).toBeDefined();
    const combined = `${captured!.text}\n${captured!.html}`;
    expect(combined).toContain(`https://${customDomain}`);
    expect(combined).not.toContain("localhost:3002");
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F10-03: Divergent TenantManageDrawer component is removed and /tenants page no longer imports it",
    async () => {
      expect(repoFileExists(M2_ARTIFACT_PATHS.removedDrawer)).toBe(false);
      const tenantsSrc = readRepoFile(M2_ARTIFACT_PATHS.adminTenantsPage);
      expect(tenantsSrc).not.toContain("tenant-manage-drawer");
      expect(tenantsSrc).not.toContain("TenantManageDrawer");
    },
  );

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F10-04: /tenants page has single errorNotification banner and dark-mode loading skeleton",
    async () => {
      const tenantsSrc = readRepoFile(M2_ARTIFACT_PATHS.adminTenantsPage);
      const errorRenderMatches = tenantsSrc.match(/\{errorNotification\s*&&/g) || [];
      expect(errorRenderMatches.length).toBe(1);
      expect(tenantsSrc).toContain("dark:bg-[#12131A]");
    },
  );

  test.skipIf(shouldSkipM2UiCheck())(
    "T1-F10-05: / and /tenants render Manage links to /tenants/:id and Portal links using getTenantPortalUrl",
    async () => {
      const html = await withTempEnv({ NEXT_PUBLIC_USE_MOCK: "true" }, () =>
        renderRepoPageToHtml(M2_ARTIFACT_PATHS.adminDashboardPage),
      );
      expect(html).toContain("/tenants/");
      expect(html).not.toContain("/tenants?manage=");

      const dashboardSrc = readRepoFile(M2_ARTIFACT_PATHS.adminDashboardPage);
      const tenantsSrc = readRepoFile(M2_ARTIFACT_PATHS.adminTenantsPage);
      expect(dashboardSrc).toContain("getTenantPortalUrl");
      expect(tenantsSrc).toContain("getTenantPortalUrl");
    },
  );
});
