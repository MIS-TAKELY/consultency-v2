import { createAuthClient } from "better-auth/react";
import { organizationClient, adminClient } from "better-auth/client/plugins";

const rawApiUrl = process.env.NEXT_PUBLIC_API_URL;
const validApiUrl =
  rawApiUrl && rawApiUrl !== "undefined" && rawApiUrl !== "null"
    ? rawApiUrl
    : "http://localhost:4005";

export const authClient = createAuthClient({
  baseURL:
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : validApiUrl,
  plugins: [organizationClient(), adminClient()],
});

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  getSession,
} = authClient;
