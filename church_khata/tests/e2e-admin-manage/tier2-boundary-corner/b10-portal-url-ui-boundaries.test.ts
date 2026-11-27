import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { adminApiClient } from "../../../apps/admin/lib/api-client";
import { sanitizeRedirect } from "../../../apps/church/components/login-form";
import {
  M2_ARTIFACT_PATHS,
  readRepoFile,
  readTenantWorkspaceSources,
  renderRepoPageToHtml,
  resolveTenantPortalUrlHelper,
  shouldSkipM2UiCheck,
  startAdminTestServer,
  withProductionFetch,
  withTempEnv,
  type AdminTestServer,
} from "../harness";

describe("Tier 2 — B10: Portal URL, Redirect & UI Safety Boundaries", () => {
  let srv: AdminTestServer;

  beforeAll(async () => {
    srv = await startAdminTestServer();
  });

  afterAll(async () => {
    await srv.stop();
  });

  test("T2-F10-01: sanitizeRedirect rejects open redirects (//evil.com, https://evil.com, /\\evil.com, javascript:)", () => {
    expect(sanitizeRedirect("//evil.com")).toBe("/");
    expect(sanitizeRedirect("https://evil.com/phish")).toBe("/");
    expect(sanitizeRedirect("/\\evil.com")).toBe("/");
    expect(sanitizeRedirect("javascript:alert(1)")).toBe("/");
    expect(sanitizeRedirect("/finance/vouchers?tab=1")).toBe("/finance/vouchers?tab=1");
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T2-F10-02: getTenantPortalUrl strips trailing slashes/whitespace and ignores malformed customDomain",
    async () => {
      const getTenantPortalUrl = await resolveTenantPortalUrlHelper();

      expect(getTenantPortalUrl("grace", "  portal.grace.np/  ")).toBe(
        "https://portal.grace.np/login",
      );
      expect(getTenantPortalUrl("grace", "https://evil.com/bad path")).not.toContain(
        "evil.com",
      );
      expect(getTenantPortalUrl("grace", "bad domain with spaces")).toContain(
        "grace.",
      );
    },
  );

  test.skipIf(shouldSkipM2UiCheck())(
    "T2-F10-03: /tenants page does not render duplicate errorNotification alert banners",
    async () => {
      const tenantsSrc = readRepoFile(M2_ARTIFACT_PATHS.adminTenantsPage);
      const matches = tenantsSrc.match(/role="alert"/g) || [];
      expect(matches.length).toBeLessThanOrEqual(1);
    },
  );

  test("T2-F10-04: adminApiClient with NEXT_PUBLIC_USE_MOCK unset in production propagates HTTP errors (no silent fallback)", async () => {
    let caughtError: Error | null = null;
    await withProductionFetch(
      (async () =>
        new Response(JSON.stringify({ message: "Unauthorized: Super Admin required" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        })) as unknown as typeof fetch,
      async () => {
        try {
          await adminApiClient.tenants.getTenants();
        } catch (err: any) {
          caughtError = err;
        }
      },
    );

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toContain("Unauthorized");
  });

  test.skipIf(shouldSkipM2UiCheck())(
    "T2-F10-05: /tenants/[id] Danger Zone archive action gates behind typed tenant slug confirmation",
    async () => {
      const { files, combined } = readTenantWorkspaceSources();
      expect(files.length).toBeGreaterThanOrEqual(1);

      const archiveFiles = files.filter(
        (f) => /danger\s*zone/i.test(f.content) || /archive/i.test(f.content),
      );
      const archiveSrc =
        archiveFiles.length > 0
          ? archiveFiles.map((f) => f.content).join("\n")
          : combined;

      // Must contain a genuine strict slug comparison guard (e.g. confirmSlug !== tenant.slug or === tenant.slug)
      const slugGuardRegex =
        /(?:===|!==)\s*[^;\n]*\.slug\b|\b[a-zA-Z0-9_?.]*\.slug(?:\s*\?\.\s*trim\(\)|\s*\.trim\(\))?\s*(?:===|!==)/;
      expect(slugGuardRegex.test(archiveSrc)).toBe(true);

      // Must have a dynamic JSX disabled={...} expression tied to slug confirmation (not merely Tailwind disabled: classes)
      const disabledExprMatches = Array.from(
        archiveSrc.matchAll(/disabled=\{\s*([^}]+)\s*\}/g),
      ).map((m) => m[1] || "");
      expect(disabledExprMatches.length).toBeGreaterThanOrEqual(1);

      const slugDerivedVars = Array.from(
        archiveSrc.matchAll(
          /(?:const|let)\s+([a-zA-Z0-9_]+)\s*=\s*[^;\n]*(?:\.slug\b|slug)/gi,
        ),
      ).map((m) => m[1] || "");

      const hasSlugGatedDisabled = disabledExprMatches.some((expr) => {
        if (/slug|confirm|match/i.test(expr)) return true;
        return slugDerivedVars.some((ident) => new RegExp(`\\b${ident}\\b`).test(expr));
      });
      expect(hasSlugGatedDisabled).toBe(true);

      const html = await withTempEnv({ NEXT_PUBLIC_USE_MOCK: "true" }, () =>
        renderRepoPageToHtml(M2_ARTIFACT_PATHS.tenantDetailPage, {
          params: { id: srv.fixtures.tenantA.id },
        }),
      );
      expect(html).toContain("Danger Zone");
    },
  );
});
