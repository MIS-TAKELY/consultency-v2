"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Badge,
} from "@church-khata/ui";
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  Loader2,
  Building2,
} from "lucide-react";
import { authClient } from "../lib/auth-client";
import {
  extractTenantSlug,
  formatTenantName,
  getTenantInitials,
  isAccountAuthorizedForTenant,
  isKnownAccountForMockFallback,
} from "../lib/tenant-context";

export interface MemberLoginPageProps {
  initialHostname?: string;
  initialRedirect?: string;
}

export function sanitizeRedirect(url: string | null | undefined): string {
  if (!url || typeof url !== "string") {
    return "/";
  }
  const trimmed = url.trim();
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

export function LoginForm(props?: MemberLoginPageProps) {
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

  const queryRedirect = searchParams?.get ? searchParams.get("redirect") : null;
  const redirectTarget = sanitizeRedirect(initialRedirect || queryRedirect || "/");

  const queryTenant = searchParams?.get ? searchParams.get("tenant") : null;

  const [tenantSlug, setTenantSlug] = useState<string | null>(() => {
    let slug = initialHostname ? extractTenantSlug(initialHostname) : null;
    if (!slug && queryTenant) slug = queryTenant;
    return slug;
  });

  const [tenantName, setTenantName] = useState(() => {
    let slug = initialHostname ? extractTenantSlug(initialHostname) : null;
    if (!slug && queryTenant) slug = queryTenant;
    return formatTenantName(slug);
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const urlTenant = urlParams.get("tenant");
      const hostSlug = extractTenantSlug(window.location.hostname);
      const activeSlug = urlTenant || hostSlug || null;
      if (activeSlug) {
        setTenantSlug(activeSlug);
        setTenantName(formatTenantName(activeSlug));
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
        `This account is registered to another church and is not authorized to sign in to ${tenantName}. Please access your church's dedicated member portal.`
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
            document.cookie = `better-auth.session_token=mock-member-session-${Date.now()}; path=/; max-age=86400; SameSite=Lax`;
          }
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

      if (typeof document !== "undefined") {
        const active = tenantSlug || "default";
        document.cookie = `better-auth.session_tenant=${active}; path=/; max-age=86400; SameSite=Lax`;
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
          document.cookie = `better-auth.session_token=mock-member-session-${Date.now()}; path=/; max-age=86400; SameSite=Lax`;
        }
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

  const initials = getTenantInitials(tenantSlug || tenantName);

  return (
    <div className="flex min-h-[85vh] flex-col items-center justify-center p-2 selection:bg-[#4F46E5] selection:text-white">
      <div className="w-full max-w-sm space-y-5">
        {/* Branding Header */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 shadow-sm">
            <span className="font-bold text-sm text-[#4F46E5] dark:text-[#818CF8]">{initials}</span>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {tenantName}
            </h1>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Congregation Member Portal
            </p>
          </div>
          {tenantSlug && (
            <div>
              <Badge variant="outline" className="text-[10px] font-mono px-2 py-0.5">
                Subdomain: <span data-testid="tenant-slug" className="font-semibold text-foreground ml-1">{tenantSlug}</span>
              </Badge>
            </div>
          )}
        </div>

        {/* Login Card */}
        <Card className="border border-border bg-card shadow-sm p-4 space-y-3.5 dark:bg-[#12131A] dark:border-[#1E202E]">
          <div className="space-y-0.5 pb-1">
            <h2 className="text-sm font-semibold text-foreground">
              Sign in to Member Portal
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Access your verified giving receipts, family card, and ministry rosters.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300 text-xs"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              <span className="font-medium text-[11px]">{error}</span>
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-3">
            <Input
              label="Email Address"
              id="email"
              type="email"
              placeholder="member@church.org.np"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              startIcon={<Mail className="h-4 w-4 text-muted-foreground" />}
              required
              disabled={isLoading}
            />

            <Input
              label="Password"
              id="password"
              type="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              startIcon={<Lock className="h-4 w-4 text-muted-foreground" />}
              showPasswordToggle={true}
              required
              disabled={isLoading}
            />

            <Button
              type="submit"
              className="w-full h-9 font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in to Member Portal</span>
                  <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </>
              )}
            </Button>
          </form>

          {(process.env.NEXT_PUBLIC_USE_MOCK === "true" || process.env.NODE_ENV === "test") && (
            <div className="pt-2 border-t border-border dark:border-[#1E202E] space-y-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground block text-center">
                Quick Congregation Demo Sign-in
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {tenantSlug === "sachin" ? (
                  <button
                    type="button"
                    onClick={() => handleDemoSignIn("member@sachin.org.np")}
                    className="flex items-center justify-between p-2 rounded-lg border border-border bg-muted/40 hover:bg-muted/70 transition-colors text-left text-xs dark:bg-muted/10 dark:border-[#1E202E]"
                  >
                    <div className="flex items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <span className="font-semibold text-foreground text-[11px] block">Sachin Church Member</span>
                        <span className="text-[10px] text-muted-foreground">Sachin Community Church</span>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[9px]">Demo</Badge>
                  </button>
                ) : !tenantSlug || tenantSlug === "grace" || tenantSlug === "head" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("barnabas@grace.org.np")}
                      className="flex items-center justify-between p-2 rounded-lg border border-border bg-muted/40 hover:bg-muted/70 transition-colors text-left text-xs dark:bg-muted/10 dark:border-[#1E202E]"
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-3.5 w-3.5 text-[#4F46E5] dark:text-[#818CF8]" />
                        <div>
                          <span className="font-semibold text-foreground text-[11px] block">Barnabas Gurung</span>
                          <span className="text-[10px] text-muted-foreground">Kathmandu Central &bull; Household Head</span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[9px]">Demo</Badge>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoSignIn("timothy@grace.org.np")}
                      className="flex items-center justify-between p-2 rounded-lg border border-border bg-muted/40 hover:bg-muted/70 transition-colors text-left text-xs dark:bg-muted/10 dark:border-[#1E202E]"
                    >
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        <div>
                          <span className="font-semibold text-foreground text-[11px] block">Timothy Gurung</span>
                          <span className="text-[10px] text-muted-foreground">Pokhara Lakeside &bull; Relocated Member</span>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-[9px]">Demo</Badge>
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

