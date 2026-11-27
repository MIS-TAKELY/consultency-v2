import React, { Suspense } from "react";
import { headers } from "next/headers";
import { Loader2 } from "lucide-react";
import { LoginForm } from "../../components/login-form";

export default function LoginPage() {
  let hostname = "localhost:3002";
  try {
    const headersList = headers();
    hostname =
      headersList.get("x-forwarded-host") ||
      headersList.get("host") ||
      "localhost:3002";
  } catch {
    hostname = "localhost:3002";
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center p-4 bg-background">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" />
            <span>Loading authentication...</span>
          </div>
        </div>
      }
    >
      <LoginForm initialHostname={hostname} />
    </Suspense>
  );
}
