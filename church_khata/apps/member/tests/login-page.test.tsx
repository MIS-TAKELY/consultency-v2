import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { NextRequest } from "next/server";
import { LoginForm } from "../components/login-form";
import { MemberShell } from "../components/member-shell";
import {
  isAccountAuthorizedForTenant,
  isKnownAccountForMockFallback,
} from "../lib/tenant-context";
import { middleware } from "../middleware";

describe("Member App Login Form Component", () => {
  test("renders login card and branding for default tenant", () => {
    const html = renderToString(<LoginForm initialHostname="localhost:3003" />);
    expect(html).toContain("Grace Community Fellowship");
    expect(html).toContain("Email Address");
    expect(html).toContain("Password");
    expect(html).toContain("Sign in to Member Portal");
  });

  test("renders branded title and subdomain badge for custom tenant", () => {
    const html = renderToString(<LoginForm initialHostname="sachin.localhost:3003" />);
    expect(html).toContain("Sachin Community Church");
    expect(html).toContain("sachin");
  });

  test("provides quick demo sign in shortcuts for congregation testing", () => {
    const html = renderToString(<LoginForm initialHostname="localhost:3003" />);
    expect(html).toContain("Barnabas Gurung");
    expect(html).toContain("Timothy Gurung");
  });

  test("renders MemberShell with custom tenant branding in header", () => {
    const html = renderToString(
      <MemberShell tenantSlug="sachin">
        <div>Content</div>
      </MemberShell>
    );
    expect(html).toContain("Sachin Community");
    expect(html).toContain("SC");
    expect(html).toContain("Content");
  });

  test("renders MemberShell with default tenant branding in header", () => {
    const html = renderToString(
      <MemberShell>
        <div>Content</div>
      </MemberShell>
    );
    expect(html).toContain("Grace Community");
    expect(html).toContain("CK");
    expect(html).toContain("Content");
  });

  test("enforces tenant isolation for member login credentials and middleware", () => {
    expect(isAccountAuthorizedForTenant("member@sachin.org.np", "grace")).toBe(false);
    expect(isAccountAuthorizedForTenant("member@sachin.org.np", "ktm")).toBe(false);
    expect(isAccountAuthorizedForTenant("barnabas@grace.org.np", "sachin")).toBe(false);
    expect(isAccountAuthorizedForTenant("member@sachin.org.np", "sachin")).toBe(true);
    expect(isAccountAuthorizedForTenant("barnabas@grace.org.np", "grace")).toBe(true);
    expect(isKnownAccountForMockFallback("stranger@gmail.com", "sachin")).toBe(false);

    const origTestAuth = process.env.TEST_AUTH_REDIRECT;
    const origDisableAuth = process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;
    try {
      process.env.TEST_AUTH_REDIRECT = "true";
      delete process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT;

      const req = new NextRequest("http://ktm.localhost:3003/giving", {
        headers: {
          cookie: "better-auth.session_token=valid-sachin-token; better-auth.session_tenant=sachin",
        },
      });
      const res = middleware(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        "http://ktm.localhost:3003/login?redirect=%2Fgiving&tenant=ktm"
      );
    } finally {
      if (origTestAuth !== undefined) process.env.TEST_AUTH_REDIRECT = origTestAuth;
      else delete process.env.TEST_AUTH_REDIRECT;
      if (origDisableAuth !== undefined) process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT = origDisableAuth;
    }
  });
});
