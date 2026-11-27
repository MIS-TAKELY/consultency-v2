import { describe, expect, test, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import {
  extractTenantSlug,
  formatTenantName,
  formatTenantShortName,
  getTenantInitials,
  getBranchTenantMeta,
  BRANCH_TENANT_REGISTRY,
  stripPort,
} from "../lib/tenant-context";
import { middleware } from "../middleware";

describe("Branch Domain & Dedicated Tenant Context Suite", () => {
  let origTestAuth: string | undefined;
  let origDisableAuth: string | undefined;
  let origRootDomain: string | undefined;
  let origNodeEnv: string | undefined;

  beforeEach(() => {
    origTestAuth = process.env.TEST_AUTH_REDIRECT;
    origDisableAuth = process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;
    origRootDomain = process.env.ROOT_DOMAIN;
    origNodeEnv = process.env.NODE_ENV;
  });

  afterEach(() => {
    if (origTestAuth !== undefined) process.env.TEST_AUTH_REDIRECT = origTestAuth;
    else delete process.env.TEST_AUTH_REDIRECT;

    if (origDisableAuth !== undefined) process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT = origDisableAuth;
    else delete process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;

    if (origRootDomain !== undefined) process.env.ROOT_DOMAIN = origRootDomain;
    else delete process.env.ROOT_DOMAIN;

    if (origNodeEnv !== undefined) (process.env as any).NODE_ENV = origNodeEnv;
  });

  describe("Subdomain Resolution for Dedicated Branch Domains", () => {
    test("extractTenantSlug resolves branch subdomains with ports", () => {
      expect(extractTenantSlug("ktm.localhost:3002")).toBe("ktm");
      expect(extractTenantSlug("lalitpur.localhost:3002")).toBe("lalitpur");
      expect(extractTenantSlug("pokhara.localhost:3002")).toBe("pokhara");
      expect(extractTenantSlug("head.localhost:3002")).toBe("head");
      expect(extractTenantSlug("grace.localhost:3002")).toBe("grace");
      expect(extractTenantSlug("sachin.localhost:3002")).toBe("sachin");
    });

    test("extractTenantSlug handles full URLs with protocol and paths", () => {
      expect(extractTenantSlug("http://ktm.localhost:3002/finance")).toBe("ktm");
      expect(extractTenantSlug("https://lalitpur.churchkhata.com/members")).toBe("lalitpur");
      expect(extractTenantSlug("http://pokhara.localhost:3002/login?redirect=%2F")).toBe("pokhara");
    });

    test("extractTenantSlug resolves branch subdomains without ports", () => {
      expect(extractTenantSlug("ktm.localhost")).toBe("ktm");
      expect(extractTenantSlug("lalitpur.localhost")).toBe("lalitpur");
      expect(extractTenantSlug("pokhara.localhost")).toBe("pokhara");
      expect(extractTenantSlug("head.localhost")).toBe("head");
    });

    test("extractTenantSlug resolves production multi-tenant subdomains", () => {
      expect(extractTenantSlug("ktm.churchkhata.com")).toBe("ktm");
      expect(extractTenantSlug("lalitpur.churchkhata.com")).toBe("lalitpur");
      expect(extractTenantSlug("pokhara.churchkhata.com")).toBe("pokhara");
      expect(extractTenantSlug("head.churchkhata.com")).toBe("head");
    });

    test("extractTenantSlug rejects bare domains, IPs, and reserved system subdomains", () => {
      expect(extractTenantSlug("localhost:3002")).toBeNull();
      expect(extractTenantSlug("localhost")).toBeNull();
      expect(extractTenantSlug("churchkhata.com")).toBeNull();
      expect(extractTenantSlug("127.0.0.1:3002")).toBeNull();
      expect(extractTenantSlug("admin.localhost:3002")).toBeNull();
      expect(extractTenantSlug("api.localhost:3002")).toBeNull();
      expect(extractTenantSlug("app.localhost:3002")).toBeNull();
      expect(extractTenantSlug("www.localhost:3002")).toBeNull();
    });
  });

  describe("Branch Tenant Metadata & Federated Network Registry", () => {
    test("getBranchTenantMeta returns complete metadata for Kathmandu branch", () => {
      const meta = getBranchTenantMeta("ktm");
      expect(meta).not.toBeNull();
      expect(meta?.name).toBe("Kathmandu Central Hall");
      expect(meta?.shortName).toBe("Kathmandu Central");
      expect(meta?.initials).toBe("KC");
      expect(meta?.city).toBe("Kathmandu");
      expect(meta?.isBranch).toBe(true);
      expect(meta?.isHeadChurch).toBe(false);
      expect(meta?.parentSlug).toBe("head");
      expect(meta?.parentName).toBe("Grace Community Central");
      expect(meta?.branchId).toBe("br-ktm-central");
    });

    test("getBranchTenantMeta returns complete metadata for Lalitpur branch", () => {
      const meta = getBranchTenantMeta("lalitpur");
      expect(meta).not.toBeNull();
      expect(meta?.name).toBe("Lalitpur Grace Fellowship");
      expect(meta?.shortName).toBe("Lalitpur Grace");
      expect(meta?.initials).toBe("LG");
      expect(meta?.city).toBe("Lalitpur");
      expect(meta?.isBranch).toBe(true);
      expect(meta?.isHeadChurch).toBe(false);
      expect(meta?.parentSlug).toBe("head");
      expect(meta?.parentName).toBe("Grace Community Central");
      expect(meta?.branchId).toBe("br-lalitpur");
    });

    test("getBranchTenantMeta returns complete metadata for Pokhara branch", () => {
      const meta = getBranchTenantMeta("pokhara");
      expect(meta).not.toBeNull();
      expect(meta?.name).toBe("Pokhara Lakeside Branch");
      expect(meta?.shortName).toBe("Pokhara Lakeside");
      expect(meta?.initials).toBe("PL");
      expect(meta?.city).toBe("Pokhara");
      expect(meta?.isBranch).toBe(true);
      expect(meta?.isHeadChurch).toBe(false);
      expect(meta?.parentSlug).toBe("head");
      expect(meta?.parentName).toBe("Grace Community Central");
      expect(meta?.branchId).toBe("br-pokhara");
    });

    test("getBranchTenantMeta returns complete metadata for Central Head Church", () => {
      const meta = getBranchTenantMeta("head");
      expect(meta).not.toBeNull();
      expect(meta?.name).toBe("Grace Community Central");
      expect(meta?.shortName).toBe("Grace Central");
      expect(meta?.initials).toBe("GC");
      expect(meta?.city).toBe("Kathmandu");
      expect(meta?.isBranch).toBe(false);
      expect(meta?.isHeadChurch).toBe(true);
      expect(meta?.parentSlug).toBeNull();
    });

    test("getBranchTenantMeta returns null for unknown slugs", () => {
      expect(getBranchTenantMeta("unknown-tenant")).toBeNull();
      expect(getBranchTenantMeta(null)).toBeNull();
      expect(getBranchTenantMeta(undefined)).toBeNull();
    });
  });

  describe("Branch-Specific Display Names and Brand Initials", () => {
    test("formatTenantName formats dedicated branch names", () => {
      expect(formatTenantName("ktm")).toBe("Kathmandu Central Hall");
      expect(formatTenantName("lalitpur")).toBe("Lalitpur Grace Fellowship");
      expect(formatTenantName("pokhara")).toBe("Pokhara Lakeside Branch");
      expect(formatTenantName("bhaktapur")).toBe("Bhaktapur Outreach Center");
      expect(formatTenantName("head")).toBe("Grace Community Central");
      expect(formatTenantName("sachin")).toBe("Sachin Community Church");
    });

    test("formatTenantShortName formats concise names for sidebar and header", () => {
      expect(formatTenantShortName("ktm")).toBe("Kathmandu Central");
      expect(formatTenantShortName("lalitpur")).toBe("Lalitpur Grace");
      expect(formatTenantShortName("pokhara")).toBe("Pokhara Lakeside");
      expect(formatTenantShortName("head")).toBe("Grace Central");
      expect(formatTenantShortName("sachin")).toBe("Sachin Community");
      expect(formatTenantShortName(null)).toBe("Grace Community");
    });

    test("getTenantInitials returns branch initials", () => {
      expect(getTenantInitials("ktm")).toBe("KC");
      expect(getTenantInitials("lalitpur")).toBe("LG");
      expect(getTenantInitials("pokhara")).toBe("PL");
      expect(getTenantInitials("head")).toBe("GC");
      expect(getTenantInitials("sachin")).toBe("SC");
      expect(getTenantInitials("grace")).toBe("CK");
      expect(getTenantInitials(null)).toBe("CK");
    });
  });

  describe("Middleware Subdomain Routing & Tenant Isolation", () => {
    test("unauthenticated request to ktm subdomain redirects with tenant=ktm", () => {
      process.env.TEST_AUTH_REDIRECT = "true";
      delete process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;

      const req = new NextRequest("http://ktm.localhost:3002/finance");
      const res = middleware(req);

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "http://ktm.localhost:3002/login?redirect=%2Ffinance&tenant=ktm"
      );
    });

    test("unauthenticated request to lalitpur subdomain redirects with tenant=lalitpur", () => {
      process.env.TEST_AUTH_REDIRECT = "true";
      delete process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;

      const req = new NextRequest("http://lalitpur.localhost:3002/members");
      const res = middleware(req);

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "http://lalitpur.localhost:3002/login?redirect=%2Fmembers&tenant=lalitpur"
      );
    });

    test("session token bound to ktm is strictly blocked and redirected when accessing lalitpur", () => {
      process.env.TEST_AUTH_REDIRECT = "true";

      const req = new NextRequest("http://lalitpur.localhost:3002/finance", {
        headers: {
          cookie: "better-auth.session_token=valid-ktm-token; better-auth.session_tenant=ktm",
        },
      });
      const res = middleware(req);

      // Must redirect to lalitpur login to re-authenticate against target tenant
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "http://lalitpur.localhost:3002/login?redirect=%2Ffinance&tenant=lalitpur"
      );
    });

    test("session token bound to ktm is allowed to access ktm domain", () => {
      process.env.TEST_AUTH_REDIRECT = "true";

      const req = new NextRequest("http://ktm.localhost:3002/finance", {
        headers: {
          cookie: "better-auth.session_token=valid-ktm-token; better-auth.session_tenant=ktm",
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("x-tenant-slug")).toBe("ktm");
    });

    test("query parameter ?tenant=ktm on bare localhost forwards x-tenant-slug", () => {
      process.env.TEST_AUTH_REDIRECT = "true";

      const req = new NextRequest("http://localhost:3002/finance?tenant=ktm", {
        headers: {
          cookie: "better-auth.session_token=valid-ktm-token; better-auth.session_tenant=ktm",
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("x-tenant-slug")).toBe("ktm");
    });

    test("head and grace are accepted as compatible head church aliases in middleware", () => {
      process.env.TEST_AUTH_REDIRECT = "true";

      const req = new NextRequest("http://grace.localhost:3002/finance", {
        headers: {
          cookie: "better-auth.session_token=head-session-token; better-auth.session_tenant=head",
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    });
  });
});

