import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { extractTenantSlug } from "./lib/tenant-context";

/**
 * Protected dashboard route prefixes in Church Khata Church App.
 * These routes require an authenticated Better Auth session.
 */
export const PROTECTED_ROUTES = [
  "/",
  "/finance",
  "/members",
  "/attendance",
  "/transfers",
  "/pastoral-care",
  "/approvals",
  "/activities",
  "/monthly-pack",
];

/**
 * Determines if a given pathname belongs to the protected dashboard hierarchy.
 */
export function isProtectedRoute(pathname: string): boolean {
  if (pathname === "/") return true;
  return PROTECTED_ROUTES.some((route) => {
    if (route === "/") return false;
    return pathname === route || pathname.startsWith(`${route}/`);
  });
}

/**
 * Regular expression matching recognized static web asset extensions.
 * Avoids false positive bypasses on route parameters containing dots (e.g. /members/user.1).
 */
const STATIC_ASSET_REGEX =
  /\.(?:png|jpg|jpeg|gif|svg|ico|css|js|map|woff|woff2|ttf|eot|webp|avif|webmanifest)$/i;

/**
 * Determines if a given pathname is explicitly public or static assets.
 */
export function isPublicOrStaticRoute(pathname: string): boolean {
  if (
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    STATIC_ASSET_REGEX.test(pathname)
  ) {
    return true;
  }
  return false;
}

/**
 * Checks whether auth redirection should be bypassed for test runners or explicit flags.
 */
export function shouldBypassAuth(request: NextRequest): boolean {
  if (process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT === "true") {
    return true;
  }
  if (process.env.DISABLE_AUTH_REDIRECT === "true") {
    return true;
  }

  // Allow bypass header during local testing/dev, but strictly reject in production environments
  if (
    process.env.NODE_ENV !== "production" &&
    request.headers.get("x-disable-auth-redirect") === "true"
  ) {
    return true;
  }

  // Preserve compatibility with automated test runners when running under NODE_ENV === 'test'
  // unless explicitly testing the authentication redirect flow
  if (
    process.env.NODE_ENV === "test" &&
    process.env.TEST_AUTH_REDIRECT !== "true" &&
    request.headers.get("x-test-auth-redirect") !== "true"
  ) {
    return true;
  }

  return false;
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hostHeader =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.hostname;
  const hostTenant = extractTenantSlug(hostHeader);
  const queryTenant = request.nextUrl.searchParams.get("tenant");
  const tenantSlug =
    hostTenant ||
    (queryTenant ? queryTenant.toLowerCase().trim() : null);

  const requestHeaders = new Headers(request.headers);
  if (tenantSlug) {
    requestHeaders.set("x-tenant-slug", tenantSlug);
  }

  // 1. Exclude public and static routes
  if (isPublicOrStaticRoute(pathname)) {
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    if (tenantSlug) {
      response.headers.set("x-tenant-slug", tenantSlug);
    }
    return response;
  }

  // 2. Check test environment or explicit disable toggle
  if (shouldBypassAuth(request)) {
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    if (tenantSlug) {
      response.headers.set("x-tenant-slug", tenantSlug);
    }
    return response;
  }

  // 3. Check if current route is protected
  if (!isProtectedRoute(pathname)) {
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    if (tenantSlug) {
      response.headers.set("x-tenant-slug", tenantSlug);
    }
    return response;
  }

  // 4. Verify Better Auth session token cookie
  const rawSessionToken =
    request.cookies.get("better-auth.session_token")?.value ||
    request.cookies.get("__Secure-better-auth.session_token")?.value;

  const sessionToken = (rawSessionToken || "").replace(/^"|"$/g, "").trim();

  if (!sessionToken) {
    const loginUrl = new URL("/login", request.url);
    const target = `${pathname}${search}`;
    loginUrl.searchParams.set("redirect", target);

    // If host has a tenant subdomain (e.g. ktm.localhost:3002), forward tenant slug
    if (tenantSlug) {
      loginUrl.searchParams.set("tenant", tenantSlug);
    }

    return NextResponse.redirect(loginUrl);
  }

  // 5. Cross-tenant domain isolation: enforce that credentials bound to branch X cannot access branch Y
  const rawSessionTenant = request.cookies.get("better-auth.session_tenant")?.value;
  const sessionTenant = (rawSessionTenant || "").replace(/^"|"$/g, "").trim();
  const isHeadAlias =
    (sessionTenant === "head" && tenantSlug === "grace") ||
    (sessionTenant === "grace" && tenantSlug === "head");

  if (
    sessionTenant &&
    tenantSlug &&
    sessionTenant !== tenantSlug &&
    !isHeadAlias
  ) {
    const loginUrl = new URL("/login", request.url);
    const target = `${pathname}${search}`;
    loginUrl.searchParams.set("redirect", target);
    loginUrl.searchParams.set("tenant", tenantSlug);
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  if (tenantSlug) {
    response.headers.set("x-tenant-slug", tenantSlug);
  }
  return response;
}

export const config = {
  matcher: [
    "/",
    "/finance/:path*",
    "/members/:path*",
    "/attendance/:path*",
    "/transfers/:path*",
    "/pastoral-care/:path*",
    "/approvals/:path*",
    "/activities/:path*",
    "/monthly-pack/:path*",
  ],
};
