import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { extractTenantSlug } from "./lib/tenant-context";

/**
 * Protected routes in Church Khata Member App.
 * These routes require an authenticated Better Auth session.
 */
export const PROTECTED_ROUTES = [
  "/",
  "/giving",
  "/roster",
  "/attendance",
  "/family",
  "/transfer",
  "/profile",
  "/directory",
];

export function isProtectedRoute(pathname: string): boolean {
  if (pathname === "/") return true;
  return PROTECTED_ROUTES.some((route) => {
    if (route === "/") return false;
    return pathname === route || pathname.startsWith(`${route}/`);
  });
}

const STATIC_ASSET_REGEX =
  /\.(?:png|jpg|jpeg|gif|svg|ico|css|js|map|woff|woff2|ttf|eot|webp|avif|webmanifest)$/i;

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

export function shouldBypassAuth(request: NextRequest): boolean {
  if (process.env.NEXT_PUBLIC_DISABLE_AUTH_REDIRECT === "true") {
    return true;
  }
  if (process.env.DISABLE_AUTH_REDIRECT === "true") {
    return true;
  }
  if (
    process.env.NODE_ENV !== "production" &&
    request.headers.get("x-disable-auth-redirect") === "true"
  ) {
    return true;
  }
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

  // 1. Exclude public and static routes
  if (isPublicOrStaticRoute(pathname)) {
    return NextResponse.next();
  }

  // 2. Check test environment or explicit disable toggle
  if (shouldBypassAuth(request)) {
    return NextResponse.next();
  }

  // 3. Check if current route is protected
  if (!isProtectedRoute(pathname)) {
    return NextResponse.next();
  }

  // 4. Verify Better Auth session token cookie
  const rawSessionToken =
    request.cookies.get("better-auth.session_token")?.value ||
    request.cookies.get("__Secure-better-auth.session_token")?.value;

  const sessionToken = (rawSessionToken || "").replace(/^"|"$/g, "").trim();

  const hostHeader =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.hostname;
  const hostTenant = extractTenantSlug(hostHeader);
  const queryTenant = request.nextUrl.searchParams.get("tenant");
  const tenantSlug =
    hostTenant ||
    (queryTenant ? queryTenant.toLowerCase().trim() : null);

  if (!sessionToken) {
    const loginUrl = new URL("/login", request.url);
    const target = `${pathname}${search}`;
    loginUrl.searchParams.set("redirect", target);

    if (tenantSlug) {
      loginUrl.searchParams.set("tenant", tenantSlug);
    }

    return NextResponse.redirect(loginUrl);
  }

  // 5. Cross-tenant domain isolation: enforce that credentials bound to church X cannot access church Y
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

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/giving/:path*",
    "/roster/:path*",
    "/attendance/:path*",
    "/family/:path*",
    "/transfer/:path*",
    "/profile/:path*",
    "/directory/:path*",
  ],
};

