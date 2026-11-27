"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Button, Input } from "@church-khata/ui";
import { Lock, AlertCircle, Loader2 } from "lucide-react";
import { authClient } from "../../lib/auth-client";

export function ResetPasswordForm() {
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

  const token = searchParams?.get ? searchParams.get("token") : null;

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      await (authClient as any).resetPassword?.({
        newPassword: password,
        token: token || undefined,
      });
      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || "Failed to reset password.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-md space-y-6">
        <Card className="border border-border bg-card shadow-lg">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-lg font-semibold text-foreground">
              Reset Password
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Enter your new password to complete the reset.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <div role="alert" className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="font-medium">{error}</span>
              </div>
            )}
            {success && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                Password updated successfully.
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <Input
                label="New Password"
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                startIcon={<Lock className="h-4 w-4 text-muted-foreground" />}
                required
                disabled={isLoading}
              />
              <Input
                label="Confirm Password"
                id="confirm"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                startIcon={<Lock className="h-4 w-4 text-muted-foreground" />}
                required
                disabled={isLoading}
              />
              <Button
                type="submit"
                className="w-full h-10 gap-2 font-medium bg-[#4F46E5] hover:bg-[#4338CA] text-white"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Resetting...</span>
                  </>
                ) : (
                  <span>Reset Password</span>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
