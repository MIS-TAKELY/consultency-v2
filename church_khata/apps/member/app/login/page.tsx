import React from "react";
import { headers } from "next/headers";
import { LoginForm } from "../../components/login-form";

export const metadata = {
  title: "Sign in — Congregation Member Portal",
  description: "Sign in to access your church giving, duty rosters, and family records.",
};

export default function MemberLoginPage() {
  let hostname = "localhost:3003";
  try {
    const headersList = headers();
    hostname =
      headersList.get("x-forwarded-host") ||
      headersList.get("host") ||
      "localhost:3003";
  } catch {
    hostname = "localhost:3003";
  }

  return <LoginForm initialHostname={hostname} />;
}

