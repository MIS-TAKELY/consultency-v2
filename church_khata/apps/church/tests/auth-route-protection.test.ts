import { describe, expect, test, beforeEach, afterEach } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { NextRequest } from "next/server";
import {
  middleware,
  isProtectedRoute,
  isPublicOrStaticRoute,
  shouldBypassAuth,
  PROTECTED_ROUTES,
} from "../middleware";
import {
  extractTenantSlug,
  formatTenantName,
  stripPort,
} from "../lib/tenant-context";
import { LoginForm, sanitizeRedirect } from "../components/login-form";
import { authClient } from "../lib/auth-client";
import { ChurchDashboardShell } from "../components/church-dashboard-shell";

describe("Church App Auth & Route Protection Suite", () => {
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

  describe("Subdomain Tenant Context Detection & Formatting", () => {
    test("stripPort safely strips ports and handles IPv6 brackets", () => {
      expect(stripPort("localhost:3002")).toBe("localhost");
      expect(stripPort("sachin.localhost:3002")).toBe("sachin.localhost");
      expect(stripPort("[::1]:3002")).toBe("::1");
      expect(stripPort("::1")).toBe("::1");
      expect(stripPort("127.0.0.1:8080")).toBe("127.0.0.1");
    });

    test("extractTenantSlug extracts tenant slug from subdomain hostnames with and without ports", () => {
      expect(extractTenantSlug("sachin.localhost:3002")).toBe("sachin");
      expect(extractTenantSlug("sachin.localhost")).toBe("sachin");
      expect(extractTenantSlug("grace.localhost:3002")).toBe("grace");
      expect(extractTenantSlug("pokhara-lakeside.localhost:3000")).toBe("pokhara-lakeside");
    });

    test("extractTenantSlug ignores localhost, raw IP addresses, and reserved subdomains", () => {
      expect(extractTenantSlug("localhost")).toBeNull();
      expect(extractTenantSlug("localhost:3002")).toBeNull();
      expect(extractTenantSlug("127.0.0.1:3002")).toBeNull();
      expect(extractTenantSlug("192.168.1.10:3000")).toBeNull();
      expect(extractTenantSlug("[::1]:3002")).toBeNull();
      expect(extractTenantSlug("::1")).toBeNull();
      expect(extractTenantSlug("admin.localhost:3002")).toBeNull();
      expect(extractTenantSlug("api.localhost:3002")).toBeNull();
      expect(extractTenantSlug("www.localhost:3002")).toBeNull();
      expect(extractTenantSlug("app.localhost:3002")).toBeNull();
    });

    test("extractTenantSlug differentiates bare root domains from real tenant subdomains", () => {
      // 2-part domains are domain.tld without subdomains
      expect(extractTenantSlug("churchkhata.com")).toBeNull();
      expect(extractTenantSlug("churchkhata.com:3002")).toBeNull();
      expect(extractTenantSlug("sachin.churchkhata.com")).toBe("sachin");

      // 2-part ccTLDs (.org.np, .com.np)
      expect(extractTenantSlug("church.org.np")).toBeNull();
      expect(extractTenantSlug("sachin.church.org.np")).toBe("sachin");
      expect(extractTenantSlug("admin.church.org.np")).toBeNull();
    });

    test("extractTenantSlug supports custom ROOT_DOMAIN environment configuration", () => {
      process.env.ROOT_DOMAIN = "church-khata.hamroguruba.com.np";
      expect(
        extractTenantSlug("sachin.church-khata.hamroguruba.com.np")
      ).toBe("sachin");
      expect(
        extractTenantSlug("admin.church-khata.hamroguruba.com.np")
      ).toBeNull();
      expect(
        extractTenantSlug("church-khata.hamroguruba.com.np")
      ).toBeNull();
    });

    test("formatTenantName formats display church name correctly based on tenant slug", () => {
      expect(formatTenantName(null)).toBe("Grace Community Fellowship");
      expect(formatTenantName("")).toBe("Grace Community Fellowship");
      expect(formatTenantName("default")).toBe("Grace Community Fellowship");
      expect(formatTenantName("grace")).toBe("Grace Community Fellowship");
      expect(formatTenantName("sachin")).toBe("Sachin Community Church");
      expect(formatTenantName("pokhara")).toBe("Pokhara Lakeside Branch");
      expect(formatTenantName("biratnagar")).toBe("Biratnagar Community Church");
      expect(formatTenantName("kathmandu-central")).toBe("Kathmandu Central Community Church");
      // Does not repeat "Community Church" or "Church"
      expect(formatTenantName("pokhara-church")).toBe("Pokhara Community Church");
      expect(formatTenantName("pokhara-community-church")).toBe("Pokhara Community Church");
    });
  });

  describe("Open Redirect Protection & sanitizeRedirect Helper", () => {
    test("sanitizeRedirect allows valid relative internal paths", () => {
      expect(sanitizeRedirect("/finance")).toBe("/finance");
      expect(sanitizeRedirect("/members/mem-101?tab=tree")).toBe("/members/mem-101?tab=tree");
      expect(sanitizeRedirect("/")).toBe("/");
      expect(sanitizeRedirect("/approvals?view=pending")).toBe("/approvals?view=pending");
    });

    test("sanitizeRedirect rejects external URLs, protocol-relative URLs, and script schemes", () => {
      expect(sanitizeRedirect("https://malicious.com")).toBe("/");
      expect(sanitizeRedirect("http://evil.com/login")).toBe("/");
      expect(sanitizeRedirect("//attacker.com")).toBe("/");
      expect(sanitizeRedirect("/\\evil.com")).toBe("/");
      expect(sanitizeRedirect("/finance\\evil.com")).toBe("/");
      expect(sanitizeRedirect("javascript:alert(1)")).toBe("/");
      expect(sanitizeRedirect("data:text/html,<script>alert(1)</script>")).toBe("/");
      expect(sanitizeRedirect("")).toBe("/");
      expect(sanitizeRedirect(null)).toBe("/");
      expect(sanitizeRedirect(undefined)).toBe("/");
    });
  });

  describe("Dedicated /login Page UI & Guidelines Compliance", () => {
    test("renders clean login card with tenant branding for sachin subdomain", () => {
      const html = renderToString(
        React.createElement<any>(LoginForm, { initialHostname: "sachin.localhost:3002" })
      );

      // Subdomain Tenant Context
      expect(html).toContain("Sign in to Sachin Community Church");
      expect(html).toContain("Sachin Community Church");

      // Card & Design System Tokens
      expect(html).toContain("bg-card");
      expect(html).toContain("border-border");
      expect(html).toContain("#4F46E5"); // Official primary indigo
      expect(html).toContain("CK");

      // Form Elements
      expect(html).toContain("Email Address");
      expect(html).toContain("name@church.org.np");
      expect(html).toContain("Password");
      expect(html).toContain("Sign in to Dashboard");
    });

    test("renders tenant context passed via searchParams prop during SSR", () => {
      const html = renderToString(
        React.createElement<any>(LoginForm, {
          searchParams: { tenant: "sachin", redirect: "/finance" },
        })
      );
      expect(html).toContain("Sign in to Sachin Community Church");
      expect(html).toContain("Sachin Community Church");
    });

    test("renders default Grace Community Fellowship context when no subdomain is present", () => {
      const html = renderToString(
        React.createElement<any>(LoginForm, { initialHostname: "localhost:3002" })
      );
      expect(html).toContain("Sign in to Grace Community Fellowship");
      expect(html).toContain("Grace Community Fellowship");
    });

    test("includes quick demo sign-in buttons for Demo Branch Pastor and Demo Treasurer", () => {
      const html = renderToString(React.createElement(LoginForm));

      // Quick Demo Sign-in Section
      expect(html).toContain("Quick Demo Sign-In");
      expect(html).toContain("Demo Branch Pastor");
      expect(html).toContain("pastor@grace.org.np");
      expect(html).toContain("Branch Pastor");

      expect(html).toContain("Demo Treasurer");
      expect(html).toContain("treasurer@grace.org.np");
      expect(html).toContain("Treasurer");
    });

    test("contains zero emojis in the entire login screen rendering", () => {
      const html = renderToString(
        React.createElement<any>(LoginForm, { initialHostname: "sachin.localhost:3002" })
      );
      const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
      expect(emojiRegex.test(html)).toBe(false);
    });

    test("authClient exports signIn.email function used by login flow", () => {
      expect(typeof authClient.signIn.email).toBe("function");
    });

    test("Better Auth signIn.email properly receives 401 Unauthorized for invalid credentials on a live server", async () => {
      const testServer = Bun.serve({
        port: 4055,
        fetch() {
          return new Response(
            JSON.stringify({
              message: "Invalid email or password",
              status: 401,
            }),
            {
              status: 401,
              headers: { "Content-Type": "application/json" },
            }
          );
        },
      });

      try {
        const { createAuthClient } = await import("better-auth/react");
        const client = createAuthClient({ baseURL: "http://localhost:4055" });
        const res = await client.signIn.email({
          email: "pastor@grace.org.np",
          password: "incorrect-password",
        });

        expect(res.error).toBeDefined();
        expect(res.error?.status).toBe(401);
        expect(res.error?.message).toBe("Invalid email or password");
      } finally {
        testServer.stop();
      }
    });
  });

  describe("Next.js Middleware Route Protection & Edge Security", () => {
    test("isProtectedRoute identifies all required dashboard routes", () => {
      expect(isProtectedRoute("/")).toBe(true);
      expect(isProtectedRoute("/finance")).toBe(true);
      expect(isProtectedRoute("/finance/reports")).toBe(true);
      expect(isProtectedRoute("/finance/offering")).toBe(true);
      expect(isProtectedRoute("/members")).toBe(true);
      expect(isProtectedRoute("/members/mem-101")).toBe(true);
      expect(isProtectedRoute("/members/new")).toBe(true);
      expect(isProtectedRoute("/attendance")).toBe(true);
      expect(isProtectedRoute("/transfers")).toBe(true);
      expect(isProtectedRoute("/pastoral-care")).toBe(true);
      expect(isProtectedRoute("/approvals")).toBe(true);
      expect(isProtectedRoute("/activities")).toBe(true);
      expect(isProtectedRoute("/monthly-pack")).toBe(true);

      // Unprotected routes
      expect(isProtectedRoute("/login")).toBe(false);
      expect(isProtectedRoute("/about")).toBe(false);
    });

    test("isPublicOrStaticRoute excludes /login, static assets, favicon, and api endpoints", () => {
      expect(isPublicOrStaticRoute("/login")).toBe(true);
      expect(isPublicOrStaticRoute("/login/reset")).toBe(true);
      expect(isPublicOrStaticRoute("/favicon.ico")).toBe(true);
      expect(isPublicOrStaticRoute("/_next/static/chunks/main.js")).toBe(true);
      expect(isPublicOrStaticRoute("/api/auth/session")).toBe(true);
      expect(isPublicOrStaticRoute("/api/v1/finance/funds")).toBe(true);
      expect(isPublicOrStaticRoute("/images/logo.png")).toBe(true);
      expect(isPublicOrStaticRoute("/app.css")).toBe(true);

      expect(isPublicOrStaticRoute("/finance")).toBe(false);
      expect(isPublicOrStaticRoute("/")).toBe(false);
      expect(isPublicOrStaticRoute("/members")).toBe(false);
    });

    test("isPublicOrStaticRoute does NOT falsely exclude protected routes containing periods in IDs", () => {
      // Must NOT be treated as static assets!
      expect(isPublicOrStaticRoute("/members/john.doe")).toBe(false);
      expect(isPublicOrStaticRoute("/members/user.1")).toBe(false);
      expect(isPublicOrStaticRoute("/finance/vouchers/v-1.0")).toBe(false);
    });

    test("unauthenticated request to protected route redirects to /login?redirect=...", () => {
      process.env.TEST_AUTH_REDIRECT = "true";
      delete process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;

      const reqFinance = new NextRequest("http://localhost:3002/finance");
      const resFinance = middleware(reqFinance);

      expect(resFinance.status).toBe(307);
      expect(resFinance.headers.get("location")).toBe(
        "http://localhost:3002/login?redirect=%2Ffinance"
      );

      const reqRoot = new NextRequest("http://localhost:3002/");
      const resRoot = middleware(reqRoot);
      expect(resRoot.status).toBe(307);
      expect(resRoot.headers.get("location")).toBe(
        "http://localhost:3002/login?redirect=%2F"
      );

      const reqMembers = new NextRequest("http://localhost:3002/members/mem-101?tab=tree");
      const resMembers = middleware(reqMembers);
      expect(resMembers.status).toBe(307);
      expect(resMembers.headers.get("location")).toBe(
        "http://localhost:3002/login?redirect=%2Fmembers%2Fmem-101%3Ftab%3Dtree"
      );
    });

    test("unauthenticated request on tenant subdomain preserves tenant context in redirect", () => {
      process.env.TEST_AUTH_REDIRECT = "true";
      delete process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;

      const reqTenant = new NextRequest("http://sachin.localhost:3002/finance");
      const resTenant = middleware(reqTenant);

      expect(resTenant.status).toBe(307);
      expect(resTenant.headers.get("location")).toBe(
        "http://sachin.localhost:3002/login?redirect=%2Ffinance&tenant=sachin"
      );
    });

    test("unauthenticated request to route with period is strictly redirected, not bypassed", () => {
      process.env.TEST_AUTH_REDIRECT = "true";
      delete process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;

      const reqDot = new NextRequest("http://localhost:3002/members/john.doe");
      const resDot = middleware(reqDot);

      expect(resDot.status).toBe(307);
      expect(resDot.headers.get("location")).toBe(
        "http://localhost:3002/login?redirect=%2Fmembers%2Fjohn.doe"
      );
    });

    test("authenticated request with better-auth.session_token cookie is allowed through", () => {
      process.env.TEST_AUTH_REDIRECT = "true";

      const req = new NextRequest("http://localhost:3002/finance", {
        headers: {
          cookie: "better-auth.session_token=valid-user-session-token",
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    });

    test("authenticated request with __Secure-better-auth.session_token cookie is allowed through", () => {
      process.env.TEST_AUTH_REDIRECT = "true";

      const req = new NextRequest("http://localhost:3002/approvals", {
        headers: {
          cookie: "__Secure-better-auth.session_token=secure-prod-token",
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    });

    test("empty or whitespace session cookie is rejected and redirected", () => {
      process.env.TEST_AUTH_REDIRECT = "true";

      const req = new NextRequest("http://localhost:3002/finance", {
        headers: {
          cookie: 'better-auth.session_token=""',
        },
      });
      const res = middleware(req);

      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "http://localhost:3002/login?redirect=%2Ffinance"
      );
    });

    test("public /login route and static assets are never redirected", () => {
      process.env.TEST_AUTH_REDIRECT = "true";

      const loginReq = new NextRequest("http://localhost:3002/login");
      const loginRes = middleware(loginReq);
      expect(loginRes.status).toBe(200);
      expect(loginRes.headers.get("location")).toBeNull();

      const staticReq = new NextRequest("http://localhost:3002/_next/static/css/app.css");
      const staticRes = middleware(staticReq);
      expect(staticRes.status).toBe(200);

      const apiReq = new NextRequest("http://localhost:3002/api/v1/funds");
      const apiRes = middleware(apiReq);
      expect(apiRes.status).toBe(200);
    });

    test("x-disable-auth-redirect header is ignored in production environment", () => {
      process.env.TEST_AUTH_REDIRECT = "true";
      (process.env as any).NODE_ENV = "production";

      const req = new NextRequest("http://localhost:3002/finance", {
        headers: {
          "x-disable-auth-redirect": "true",
        },
      });
      const res = middleware(req);

      // Must NOT allow bypass in production
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/login");
    });

    test("NEXT_PUBLIC_DISABLE_AUTH_REDIRECT === 'true' bypasses auth redirect for test environments", () => {
      process.env.TEST_AUTH_REDIRECT = "true";
      process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT = "true";

      const req = new NextRequest("http://localhost:3002/finance");
      const res = middleware(req);

      // Should bypass and not redirect
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    });

    test("NODE_ENV === 'test' without explicit test redirect flag bypasses auth redirect to protect test runners", () => {
      delete process.env.TEST_AUTH_REDIRECT;
      (process.env as any).NODE_ENV = "test";

      const req = new NextRequest("http://localhost:3002/finance");
      const res = middleware(req);

      // Should bypass to avoid breaking automated test suites
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    });
  });

  describe("ChurchDashboardShell integration with /login", () => {
    test("ChurchDashboardShell renders full operations shell on default path", () => {
      const shellHtml = renderToString(
        React.createElement(
          ChurchDashboardShell,
          null,
          React.createElement("div", { "data-testid": "dashboard-content" }, "Dashboard Content")
        )
      );
      expect(shellHtml).toContain("Grace Community");
      expect(shellHtml).toContain("w-64");
    });
  });
});
