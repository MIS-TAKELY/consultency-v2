import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const STATIC_ASSET_REGEX =
  /\.(?:png|jpg|jpeg|gif|svg|ico|css|js|map|woff|woff2|ttf|eot|webp|avif|webmanifest)$/i;

export function isPublicOrStaticRoute(pathname: string): boolean {
  if (
    pathname === "/login" ||
    pathname.startsWith("/login/") ||
    pathname === "/reset-password" ||
    pathname.startsWith("/reset-password/") ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    STATIC_ASSET_REGEX.test(pathname)
  ) {
    return true;
  }
  return false;
}

export function isProtectedRoute(pathname: string): boolean {
  return !isPublicOrStaticRoute(pathname);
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

  if (isPublicOrStaticRoute(pathname)) {
    return NextResponse.next();
  }

  if (shouldBypassAuth(request)) {
    return NextResponse.next();
  }

  if (!isProtectedRoute(pathname)) {
    return NextResponse.next();
  }

  const rawSessionToken =
    request.cookies.get("better-auth.session_token")?.value ||
    request.cookies.get("__Secure-better-auth.session_token")?.value;

  const sessionToken = (rawSessionToken || "").replace(/^"|"$/g, "").trim();

  if (!sessionToken) {
    const loginUrl = new URL("/login", request.url);
    const target = `${pathname}${search}`;
    loginUrl.searchParams.set("redirect", target);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
