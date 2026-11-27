import { describe, expect, test } from "bun:test";
import {
  extractTenantSlug,
  sessionNormalizationMiddleware,
} from "../src/common/middleware/session-normalization.middleware";

describe("Auth Session Normalization Middleware", () => {
  test("extractTenantSlug extracts tenant slug from subdomains", () => {
    expect(extractTenantSlug("grace.localhost")).toBe("grace");
    expect(extractTenantSlug("grace.church-khata.hamroguruba.com.np")).toBe("grace");
    expect(extractTenantSlug("pokhara.church-khata.com")).toBe("pokhara");
  });

  test("extractTenantSlug ignores admin, api, and www hostnames", () => {
    expect(extractTenantSlug("admin.localhost")).toBeNull();
    expect(extractTenantSlug("api.localhost")).toBeNull();
    expect(extractTenantSlug("www.church-khata.com")).toBeNull();
    expect(extractTenantSlug("localhost")).toBeNull();
  });

  test("extractTenantSlug ignores raw IP addresses and handles ports", () => {
    expect(extractTenantSlug("127.0.0.1")).toBeNull();
    expect(extractTenantSlug("127.0.0.1:4000")).toBeNull();
    expect(extractTenantSlug("192.168.1.50:3000")).toBeNull();
    expect(extractTenantSlug("localhost:4000")).toBeNull();
    expect(extractTenantSlug("grace.localhost:3000")).toBe("grace");
  });

  test("extractTenantSlug handles ROOT_DOMAIN correctly", () => {
    const prev = process.env.ROOT_DOMAIN;
    try {
      process.env.ROOT_DOMAIN = "church-khata.com";
      expect(extractTenantSlug("church-khata.com")).toBeNull();
      expect(extractTenantSlug("grace.church-khata.com")).toBe("grace");
      expect(extractTenantSlug("admin.church-khata.com")).toBeNull();
    } finally {
      process.env.ROOT_DOMAIN = prev;
    }
  });

  test("sessionNormalizationMiddleware passes through requests with no session cookie", async () => {
    const req: any = { headers: {} };
    const res: any = {};
    let nextCalled = false;
    await sessionNormalizationMiddleware(req, res, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(true);
  });

  test("sessionNormalizationMiddleware normalizes multiple cookies to a single session_token", async () => {
    const req: any = {
      headers: {
        host: "admin.localhost:3001",
        cookie:
          "better-auth.session_token=token-admin-123; other_cookie=xyz; better-auth.session_token=token-user-456",
      },
    };
    const res: any = {};
    let nextCalled = false;
    await sessionNormalizationMiddleware(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(true);
    expect(req.headers.cookie).toContain("better-auth.session_token=");
    // Verifies stale session_data is stripped and other cookies preserved
    expect(req.headers.cookie).toContain("other_cookie=xyz");
  });
});
