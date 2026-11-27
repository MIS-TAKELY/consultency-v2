"use client";

import React, { useState } from "react";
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
} from "@church-khata/ui";
import { Lock, Mail, ArrowRight, ShieldCheck, AlertCircle, Loader2, KeyRound } from "lucide-react";
import { authClient } from "../lib/auth-client";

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

export function AdminLoginForm() {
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
  const redirectTarget = sanitizeRedirect(queryRedirect || "/");

  const [isForgotMode, setIsForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const res = await (authClient.signIn as any).email({
        email: email.trim(),
        password,
      });
      if (res?.error) {
        setError(res.error.message || "Invalid credentials provided.");
        setIsLoading(false);
        return;
      }
      if (typeof window !== "undefined") {
        window.location.href = redirectTarget;
      } else if (router?.push) {
        router.push(redirectTarget);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to communicate with authentication service.");
      setIsLoading(false);
    }
  };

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
          redirectTo: "/reset-password?token=dispatched",
        });
      }
      setForgotSuccess(true);
    } catch {
      setForgotSuccess(true);
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background selection:bg-[#4F46E5] selection:text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 shadow-md">
            <span className="font-bold text-base text-[#4F46E5] dark:text-[#818CF8]">CK</span>
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Church Khata</h1>
            <p className="text-xs text-muted-foreground mt-1">Super Admin Platform Console</p>
          </div>
        </div>

        <Card className="border border-border bg-card shadow-lg">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-lg font-semibold text-foreground">
              {isForgotMode ? "Reset Password" : "Sign in to Super Admin"}
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              {isForgotMode
                ? "Enter your registered email to receive password reset instructions."
                : "Enter your Super Admin credentials to manage tenant churches."}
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

            {isForgotMode ? (
              forgotSuccess ? (
                <div className="space-y-4">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300">
                    <div className="flex items-start gap-3">
                      <KeyRound className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-semibold text-sm">Reset Instructions Dispatched</p>
                        <p className="text-muted-foreground">
                          If an account exists for <strong className="text-foreground">{forgotEmail}</strong>, password reset instructions have been sent.
                        </p>
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsForgotMode(false);
                      setForgotSuccess(false);
                      setForgotEmail("");
                    }}
                    className="w-full h-10 gap-2 text-xs"
                  >
                    <ArrowRight className="h-4 w-4" />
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
                      placeholder="superadmin@churchkhata.org.np"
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
                        <Mail className="h-4 w-4" />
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
              )
            ) : (
              <form onSubmit={handleSignIn} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Input
                    label="Email Address"
                    id="email"
                    type="email"
                    placeholder="superadmin@churchkhata.org.np"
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
                    label="Password"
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
                      <span>Sign in to Console</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>

          <CardFooter className="bg-muted/30 border-t border-border px-6 py-3 flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Better-Auth Secured
            </span>
            <span>Super Admin Only</span>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
