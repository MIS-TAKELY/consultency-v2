import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { AdminLoginForm } from "../../components/admin-login-form";

export default function LoginPage() {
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
      <AdminLoginForm />
    </Suspense>
  );
}
