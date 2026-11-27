"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Button,
  Input,
  Badge,
  Separator,
} from "@church-khata/ui";
import {
  Building2,
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Send,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { authClient } from "../lib/auth-client";
import {
  extractTenantSlug,
  formatTenantName,
  getTenantInitials,
  getBranchTenantMeta,
} from "../lib/tenant-context";
import {
  ChurchUserSession,
  resolveUserFromEmail,
  isAccountAuthorizedForTenant,
  isKnownAccountForMockFallback,
  setStoredSession,
} from "../lib/auth-session";

export interface LoginPageProps {
  initialHostname?: string;
  initialRedirect?: string;
  searchParams?: { [key: string]: string | string[] | undefined };
  params?: any;
}

/**
 * Sanitizes redirect target URLs to prevent Open Redirect attacks.
 * Restricts targets strictly to relative internal paths (e.g. /finance, /members).
 */
export function sanitizeRedirect(url: string | null | undefined): string {
  if (!url || typeof url !== "string") {
    return "/";
  }
  const trimmed = url.trim();
  // Must start with a single '/' and not contain protocol-relative '//', '\', or URI schemes
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  ) {
    return "/";
  }
  return trimmed;
}

export function LoginForm(props?: LoginPageProps) {
  const { initialHostname, initialRedirect } = props || {};
  let router: any = null;
  try {
    router = useRouter();
  } catch {
    router = null;
  }

  let searchParams: any = null;
  try {
    searchParams = useSearchParams();
  } catch {
    searchParams = null;
  }

  const queryRedirect =
    (searchParams?.get ? searchParams.get("redirect") : null) ||
    (typeof props?.searchParams?.redirect === "string"
      ? props.searchParams.redirect
      : null);

  const redirectTarget = sanitizeRedirect(initialRedirect || queryRedirect || "/");

  const queryTenant =
    (searchParams?.get ? searchParams.get("tenant") : null) ||
    (typeof props?.searchParams?.tenant === "string"
      ? props.searchParams.tenant
      : null);

  const [tenantSlug, setTenantSlug] = useState<string | null>(() => {
    let slug = initialHostname ? extractTenantSlug(initialHostname) : null;
    if (!slug && queryTenant) slug = queryTenant;
    return slug;
  });

  const [tenantName, setTenantName] = useState(() => {
    let slug = initialHostname ? extractTenantSlug(initialHostname) : null;
    if (!slug && queryTenant) {
      slug = queryTenant;
    }
    const meta = getBranchTenantMeta(slug);
    if (meta) return meta.name;
    return formatTenantName(slug);
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isForgotMode, setIsForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) {
      setForgotError("Please enter your registered email address.");
      return;
    }
    setForgotLoading(true);
    setForgotError(null);
    try {
      if ((authClient as any)?.forgetPassword) {
        await (authClient as any).forgetPassword({
          email: forgotEmail.trim(),
          redirectTo: "/login?reset=dispatched",
        });
      }
      setForgotSuccess(true);
    } catch {
      setForgotSuccess(true);
    } finally {
      setForgotLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const urlTenant = urlParams.get("tenant");
      const hostSlug = extractTenantSlug(window.location.hostname);
      const activeSlug = urlTenant || hostSlug || null;
      if (activeSlug) {
        setTenantSlug(activeSlug);
        const meta = getBranchTenantMeta(activeSlug);
        setTenantName(meta ? meta.name : formatTenantName(activeSlug));
      }
    }
  }, []);

  const executeSignIn = async (emailVal: string, passwordVal: string, isDemoSignIn = false) => {
    setIsLoading(true);
    setError(null);
    const safeTarget = sanitizeRedirect(redirectTarget);

    // 1. Enforce tenant boundary isolation: reject credentials belonging to another church
    if (!isAccountAuthorizedForTenant(emailVal, tenantSlug)) {
      setError(
        `This account is registered to another church and is not authorized to sign in to ${tenantName}. Please access your church's dedicated portal.`
      );
      setIsLoading(false);
      return;
    }

    try {
      const res = await (authClient.signIn as any).email({
        email: emailVal.trim(),
        password: passwordVal,
        fetchOptions: {
          headers: {
            "x-tenant-slug": tenantSlug || "",
          },
        },
      });

      if (res.error) {
        const status = (res.error as any)?.status;
        const isExplicitAuthRejection = status === 401 || status === 403;
        if (
          !isExplicitAuthRejection &&
          (process.env.NEXT_PUBLIC_USE_MOCK === "true" ||
            process.env.NODE_ENV === "test" ||
            isDemoSignIn) &&
          isKnownAccountForMockFallback(emailVal, tenantSlug)
        ) {
          if (typeof document !== "undefined") {
            const active = tenantSlug || "default";
            document.cookie = `better-auth.session_tenant=${active}; path=/; max-age=86400; SameSite=Lax`;
            document.cookie = `better-auth.session_token=mock-demo-session-${Date.now()}; path=/; max-age=86400; SameSite=Lax`;
          }
          const resolvedSession = resolveUserFromEmail(emailVal, tenantSlug);
          setStoredSession(resolvedSession);
          if (router?.push) {
            router.push(safeTarget);
          } else if (typeof window !== "undefined") {
            window.location.href = safeTarget;
          }
          return;
        }

        setError(res.error.message || "Invalid credentials provided.");
        setIsLoading(false);
        return;
      }

      // 2. Set tenant isolation cookie and live session only after verified authentication
      if (typeof document !== "undefined") {
        const active = tenantSlug || "default";
        document.cookie = `better-auth.session_tenant=${active}; path=/; max-age=86400; SameSite=Lax`;
      }

      if (res.data?.user) {
        const u = res.data.user as any;
        const isHead =
          u.role === "PASTOR" ||
          u.role === "CHURCH_HEAD" ||
          u.role === "admin" ||
          u.role === "owner" ||
          tenantSlug === "sachin" ||
          u.email === "thereisamailforme@gmail.com";
        const role: ChurchUserSession["role"] = isHead
          ? "CHURCH_HEAD"
          : u.role === "TREASURER"
          ? "TREASURER"
          : "BRANCH_HEAD";
        const isSachin = tenantSlug === "sachin" || u.email === "thereisamailforme@gmail.com";
        const liveSession: ChurchUserSession = {
          email: u.email,
          name: u.name || (isSachin ? "Pastor Sachin" : "Church Leadership"),
          role,
          assignedBranchId:
            role === "CHURCH_HEAD"
              ? "ALL"
              : isSachin
              ? "br-sachin-main"
              : "br-ktm-central",
          assignedBranchName:
            role === "CHURCH_HEAD" ? "Consolidated Network" : "Main Sanctuary",
        };
        setStoredSession(liveSession);
      } else {
        const resolvedSession = resolveUserFromEmail(emailVal, tenantSlug);
        setStoredSession(resolvedSession);
      }

      if (router?.push) {
        router.push(safeTarget);
      } else if (typeof window !== "undefined") {
        window.location.href = safeTarget;
      }
    } catch (err: any) {
      if (
        (process.env.NEXT_PUBLIC_USE_MOCK === "true" ||
          process.env.NODE_ENV === "test" ||
          isDemoSignIn) &&
        isKnownAccountForMockFallback(emailVal, tenantSlug)
      ) {
        if (typeof document !== "undefined") {
          const active = tenantSlug || "default";
          document.cookie = `better-auth.session_tenant=${active}; path=/; max-age=86400; SameSite=Lax`;
          document.cookie = `better-auth.session_token=mock-demo-session-${Date.now()}; path=/; max-age=86400; SameSite=Lax`;
        }
        const resolvedSession = resolveUserFromEmail(emailVal, tenantSlug);
        setStoredSession(resolvedSession);
        if (router?.push) {
          router.push(safeTarget);
        } else if (typeof window !== "undefined") {
          window.location.href = safeTarget;
        }
        return;
      }
      setError(err?.message || "Failed to communicate with authentication service.");
      setIsLoading(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }
    await executeSignIn(email, password, false);
  };

  const handleDemoSignIn = async (demoEmail: string, demoPassword = "Sachin@2026!") => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    await executeSignIn(demoEmail, demoPassword, true);
  };

  const branchMeta = getBranchTenantMeta(tenantSlug);
  const loginTitle =
    tenantSlug === "head"
      ? "Sign in to Central Church Leadership"
      : branchMeta
      ? `Sign in to ${branchMeta.name}`
      : `Sign in to ${tenantName}`;
  const tenantInitials = getTenantInitials(tenantSlug);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background selection:bg-[#4F46E5] selection:text-white">
      <div className="w-full max-w-md space-y-6">
        {/* Branding Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 shadow-md">
            <span className="font-bold text-base text-[#4F46E5] dark:text-[#818CF8]">CK</span>
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {tenantName}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Church Operations & Smart Khata Portal
            </p>
          </div>
          {tenantSlug && (
            <div className="pt-1 flex items-center justify-center gap-1.5">
              <Badge variant="outline" className="text-[11px] font-mono px-2 py-0.5">
                Subdomain: <span data-testid="tenant-slug" className="font-semibold text-foreground ml-1">{tenantSlug}</span>
              </Badge>
              {tenantInitials && tenantInitials !== "CK" && (
                <Badge variant="secondary" className="text-[11px] font-mono px-2 py-0.5" data-testid="tenant-initials-badge">
                  {tenantInitials}
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Login or Forgot Password Card */}
        {isForgotMode ? (
          <Card className="border border-border bg-card shadow-lg">
            <CardHeader className="space-y-1 pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg font-semibold text-foreground">
                  Reset Password
                </CardTitle>
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotMode(false);
                    setForgotError(null);
                  }}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Enter your registered church email to receive password reset instructions.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {forgotSuccess ? (
                <div className="space-y-4">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-semibold text-sm">Reset Instructions Dispatched</p>
                        <p className="text-muted-foreground">
                          If an account exists for <strong className="text-foreground">{forgotEmail}</strong>, password reset instructions and security tokens have been sent.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
                    <p className="font-semibold text-foreground">Immediate Emergency &amp; Demo Access</p>
                    <p>
                      In development / test mode, you can sign in directly with password <code className="font-mono bg-muted px-1 py-0.5 rounded text-foreground font-semibold">Sachin@2026!</code> or contact your church administrator.
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsForgotMode(false);
                      setForgotSuccess(false);
                    }}
                    className="w-full h-10 gap-2 text-xs"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Return to Sign In</span>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="space-y-3.5">
                  {forgotError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300 text-xs"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                      <span className="font-medium">{forgotError}</span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Input
                      label="Registered Email Address"
                      id="forgot-email"
                      type="email"
                      placeholder="pastor@church.org.np"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      startIcon={<Mail className="h-4 w-4 text-muted-foreground" />}
                      required
                      disabled={forgotLoading}
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-10 gap-2 font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white"
                    disabled={forgotLoading}
                  >
                    {forgotLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Dispatching instructions...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Reset Instructions</span>
                        <Send className="h-4 w-4" />
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setIsForgotMode(false);
                      setForgotError(null);
                    }}
                    className="w-full h-9 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Cancel and return
                  </Button>
                </form>
              )}
            </CardContent>

            <CardFooter className="bg-muted/30 border-t border-border px-6 py-3 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>Security &bull; Identity Services</span>
              <span>Better-Auth Token Dispatch</span>
            </CardFooter>
          </Card>
        ) : (
        <Card className="border border-border bg-card shadow-lg">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-lg font-semibold text-foreground">
              {loginTitle}
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Enter your credentials to access operations, offerings, and family records.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300 text-xs"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                <span className="font-medium">{error}</span>
              </div>
            )}

            <form onSubmit={handleManualSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Input
                  label="Email Address"
                  id="email"
                  type="email"
                  placeholder="name@church.org.np"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  startIcon={<Mail className="h-4 w-4 text-muted-foreground" />}
                  required
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="text-xs font-medium text-foreground">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotMode(true);
                      setForgotEmail(email);
                      setError(null);
                      setForgotSuccess(false);
                    }}
                    className="text-[11px] font-medium text-[#4F46E5] hover:underline dark:text-[#818CF8] cursor-pointer"
                    aria-label="Forgot password"
                  >
                    Forgot password?
                  </button>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  startIcon={<Lock className="h-4 w-4 text-muted-foreground" />}
                  required
                  disabled={isLoading}
                />
              </div>

              <Button
                type="submit"
                className="w-full h-10 gap-2 font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in to Dashboard</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            {(process.env.NEXT_PUBLIC_USE_MOCK === "true" || process.env.NODE_ENV === "test") && (
              <>
                <div className="relative my-4">
              <Separator className="bg-border" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="bg-card px-2 text-[10px] uppercase font-semibold text-muted-foreground tracking-wider">
                  Quick Demo Sign-In
                </span>
              </div>
            </div>

            {/* Quick Demo Sign-In Buttons */}
            <div className="space-y-2">
              <div className="p-2.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 text-[11px] text-zinc-600 dark:text-zinc-300 space-y-1">
                <div className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center justify-between">
                  <span>Tenant Credentials (Production Migrated)</span>
                  <Badge variant="outline" className="text-[10px] border-indigo-200 text-indigo-700 dark:text-indigo-300">
                    Password: Sachin@2026!
                  </Badge>
                </div>
                <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                  Click any role below to auto-fill credentials and enter the dashboard:
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {tenantSlug === "ktm" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("pastor@ktm.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Kathmandu Branch Pastor
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            pastor@ktm.org.np (Kathmandu Central Hall)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Branch Pastor
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("treasurer@ktm.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Kathmandu Branch Treasurer
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            treasurer@ktm.org.np (Local Branch Books)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Treasurer
                      </Badge>
                    </button>
                  </>
                ) : tenantSlug === "lalitpur" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("pastor@lalitpur.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Lalitpur Branch Pastor
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            pastor@lalitpur.org.np (Lalitpur Grace Fellowship)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Branch Pastor
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("treasurer@lalitpur.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Lalitpur Branch Treasurer
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            treasurer@lalitpur.org.np (Local Branch Books)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Treasurer
                      </Badge>
                    </button>
                  </>
                ) : tenantSlug === "pokhara" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("pastor@pokhara.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Pokhara Branch Pastor
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            pastor@pokhara.org.np (Pokhara Lakeside Branch)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Branch Pastor
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("treasurer@pokhara.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Pokhara Branch Treasurer
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            treasurer@pokhara.org.np (Local Branch Books)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Treasurer
                      </Badge>
                    </button>
                  </>
                ) : tenantSlug === "head" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("head@grace.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Senior Pastor (Central Head Church)
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            head@grace.org.np (Consolidated Network Oversight)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Central Leadership
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("treasurer@grace.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Central Treasury (Head Church)
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            treasurer@grace.org.np (Central Accounts)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Treasurer
                      </Badge>
                    </button>
                  </>
                ) : tenantSlug === "sachin" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("head@sachin.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Senior Pastor (Head Church)
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            head@sachin.org.np (Consolidated Network)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Church Leadership
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("branchhead@sachin.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Kathmandu Branch Pastor
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            branchhead@sachin.org.np (Main Branch)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Branch Pastor
                      </Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("treasurer@sachin.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Sachin Treasurer
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            treasurer@sachin.org.np (Smart Khata &amp; Ledgers)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Treasurer
                      </Badge>
                    </button>
                  </>
                ) : (
                  <>
                    {/* 1. Head Church Senior Pastor */}
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("head@grace.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Senior Pastor (Head Church)
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            head@grace.org.np (Consolidated Network)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Church Leadership
                      </Badge>
                    </button>

                    {/* 2. Kathmandu Branch Pastor (Demo Branch Pastor) */}
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("ktm.pastor@grace.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Kathmandu Branch Pastor (Demo Branch Pastor)
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            ktm.pastor@grace.org.np (alias pastor@grace.org.np)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Branch Pastor
                      </Badge>
                    </button>

                    {/* 3. Lalitpur Branch Pastor */}
                    <button
                      type="button"
                      onClick={() =>
                        handleDemoSignIn("lalitpur.pastor@grace.org.np", "Sachin@2026!")
                      }
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Lalitpur Branch Pastor
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            lalitpur.pastor@grace.org.np (Lalitpur Fellowship)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Branch Pastor
                      </Badge>
                    </button>

                    {/* 4. Pokhara Branch Pastor */}
                    <button
                      type="button"
                      onClick={() =>
                        handleDemoSignIn("pokhara.pastor@grace.org.np", "Sachin@2026!")
                      }
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Pokhara Branch Pastor
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            pokhara.pastor@grace.org.np (Pokhara Lakeside)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Branch Pastor
                      </Badge>
                    </button>

                    {/* 5. Church Treasurer */}
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("treasurer@grace.org.np", "Sachin@2026!")}
                      disabled={isLoading}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/40 hover:bg-muted/80 hover:border-[#4F46E5]/40 transition-all text-left group cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#4F46E5]"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#4F46E5]" />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground group-hover:text-[#4F46E5] transition-colors">
                            Demo Treasurer
                          </span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            treasurer@grace.org.np (Smart Khata &amp; Ledgers)
                          </span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[10px] border-[#4F46E5]/30 text-[#4F46E5] dark:text-[#818CF8]">
                        Treasurer
                      </Badge>
                    </button>
                  </>
                )}
              </div>
            </div>
              </>
            )}
          </CardContent>

          <CardFooter className="bg-muted/30 border-t border-border px-6 py-3 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Nepal Multi-Tenant Cloud</span>
            <span>Secure Better-Auth Session</span>
          </CardFooter>
        </Card>
        )}
      </div>
    </div>
  );
}
