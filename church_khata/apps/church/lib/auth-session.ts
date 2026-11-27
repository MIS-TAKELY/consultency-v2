export interface ChurchUserSession {
  email: string;
  name: string;
  role: "CHURCH_HEAD" | "BRANCH_HEAD" | "TREASURER";
  assignedBranchId: string;
  assignedBranchName: string;
}

export const DEDICATED_ACCOUNTS: Record<string, ChurchUserSession> = {
  "head@grace.org.np": {
    email: "head@grace.org.np",
    name: "Senior Pastor Sachin (Head Church)",
    role: "CHURCH_HEAD",
    assignedBranchId: "ALL",
    assignedBranchName: "Consolidated Network",
  },
  "head@sachin.org.np": {
    email: "head@sachin.org.np",
    name: "Senior Pastor Sachin (Head Church)",
    role: "CHURCH_HEAD",
    assignedBranchId: "ALL",
    assignedBranchName: "Consolidated Network",
  },
  "ktm.pastor@grace.org.np": {
    email: "ktm.pastor@grace.org.np",
    name: "Pastor Anand (Kathmandu Branch)",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-ktm-central",
    assignedBranchName: "Kathmandu Central Hall",
  },
  "pastor@grace.org.np": {
    email: "pastor@grace.org.np",
    name: "Demo Branch Pastor",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-ktm-central",
    assignedBranchName: "Kathmandu Central Hall",
  },
  "pastor@sachin.org.np": {
    email: "pastor@sachin.org.np",
    name: "Senior Pastor Sachin",
    role: "CHURCH_HEAD",
    assignedBranchId: "ALL",
    assignedBranchName: "Consolidated Network",
  },
  "thereisamailforme@gmail.com": {
    email: "thereisamailforme@gmail.com",
    name: "Pastor Sachin",
    role: "CHURCH_HEAD",
    assignedBranchId: "ALL",
    assignedBranchName: "Consolidated Network",
  },
  "lalitpur.pastor@grace.org.np": {
    email: "lalitpur.pastor@grace.org.np",
    name: "Pastor Timothy (Lalitpur Branch)",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-lalitpur",
    assignedBranchName: "Lalitpur Grace Fellowship",
  },
  "pokhara.pastor@grace.org.np": {
    email: "pokhara.pastor@grace.org.np",
    name: "Pastor Silas (Pokhara Branch)",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-pokhara",
    assignedBranchName: "Pokhara Lakeside Branch",
  },
  "treasurer@grace.org.np": {
    email: "treasurer@grace.org.np",
    name: "Church Treasurer",
    role: "TREASURER",
    assignedBranchId: "br-ktm-central",
    assignedBranchName: "Kathmandu Central Hall",
  },
  "treasurer@sachin.org.np": {
    email: "treasurer@sachin.org.np",
    name: "Sachin Treasurer",
    role: "TREASURER",
    assignedBranchId: "br-ktm-central",
    assignedBranchName: "Kathmandu Central Hall",
  },
  "branchhead@sachin.org.np": {
    email: "branchhead@sachin.org.np",
    name: "Kathmandu Branch Head",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-ktm-central",
    assignedBranchName: "Kathmandu Central Hall",
  },
  "pastor@ktm.org.np": {
    email: "pastor@ktm.org.np",
    name: "Kathmandu Branch Pastor",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-ktm-central",
    assignedBranchName: "Kathmandu Central Hall",
  },
  "treasurer@ktm.org.np": {
    email: "treasurer@ktm.org.np",
    name: "Kathmandu Branch Treasurer",
    role: "TREASURER",
    assignedBranchId: "br-ktm-central",
    assignedBranchName: "Kathmandu Central Hall",
  },
  "pastor@lalitpur.org.np": {
    email: "pastor@lalitpur.org.np",
    name: "Lalitpur Branch Pastor",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-lalitpur",
    assignedBranchName: "Lalitpur Grace Fellowship",
  },
  "treasurer@lalitpur.org.np": {
    email: "treasurer@lalitpur.org.np",
    name: "Lalitpur Branch Treasurer",
    role: "TREASURER",
    assignedBranchId: "br-lalitpur",
    assignedBranchName: "Lalitpur Grace Fellowship",
  },
  "pastor@pokhara.org.np": {
    email: "pastor@pokhara.org.np",
    name: "Pokhara Branch Pastor",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-pokhara",
    assignedBranchName: "Pokhara Lakeside Branch",
  },
  "treasurer@pokhara.org.np": {
    email: "treasurer@pokhara.org.np",
    name: "Pokhara Branch Treasurer",
    role: "TREASURER",
    assignedBranchId: "br-pokhara",
    assignedBranchName: "Pokhara Lakeside Branch",
  },
  "pastor@head.org.np": {
    email: "pastor@head.org.np",
    name: "Head Church Pastor",
    role: "CHURCH_HEAD",
    assignedBranchId: "ALL",
    assignedBranchName: "Consolidated Network",
  },
};

const KNOWN_TENANT_ACCOUNTS: Record<string, string[]> = {
  sachin: [
    "head@sachin.org.np",
    "pastor@sachin.org.np",
    "treasurer@sachin.org.np",
    "branchhead@sachin.org.np",
    "member@sachin.org.np",
    "thereisamailforme@gmail.com",
  ],
  grace: [
    "head@grace.org.np",
    "pastor@head.org.np",
    "pastor@grace.org.np",
    "treasurer@grace.org.np",
    "barnabas@grace.org.np",
    "timothy@grace.org.np",
  ],
  ktm: ["ktm.pastor@grace.org.np", "pastor@ktm.org.np", "treasurer@ktm.org.np"],
  lalitpur: [
    "lalitpur.pastor@grace.org.np",
    "pastor@lalitpur.org.np",
    "treasurer@lalitpur.org.np",
  ],
  pokhara: [
    "pokhara.pastor@grace.org.np",
    "pastor@pokhara.org.np",
    "treasurer@pokhara.org.np",
  ],
};

function getKnownAccountOwnerTenant(normalizedEmail: string): string | null {
  for (const [tenant, emails] of Object.entries(KNOWN_TENANT_ACCOUNTS)) {
    if (emails.includes(normalizedEmail)) {
      return tenant;
    }
  }
  if (normalizedEmail.endsWith("@sachin.org.np")) return "sachin";
  if (normalizedEmail.endsWith("@ktm.org.np")) return "ktm";
  if (normalizedEmail.endsWith("@lalitpur.org.np")) return "lalitpur";
  if (normalizedEmail.endsWith("@pokhara.org.np")) return "pokhara";
  if (normalizedEmail.endsWith("@bhaktapur.org.np")) return "bhaktapur";
  if (normalizedEmail.endsWith("@head.org.np") || normalizedEmail.endsWith("@grace.org.np")) {
    if (normalizedEmail.startsWith("ktm.")) return "ktm";
    if (normalizedEmail.startsWith("lalitpur.")) return "lalitpur";
    if (normalizedEmail.startsWith("pokhara.")) return "pokhara";
    if (normalizedEmail.startsWith("bhaktapur.")) return "bhaktapur";
    return "grace";
  }
  return null;
}

/**
 * Validates whether an email account is authorized to sign into a given church tenant portal.
 * Known dedicated/seeded accounts are strictly bounded to their church (with Central Leadership oversight
 * across Grace network branches). Unrecognized/custom emails (e.g. Gmail accounts of onboarded churches)
 * are allowed through to the backend Better Auth hook, which enforces membership against PostgreSQL.
 */
export function isAccountAuthorizedForTenant(
  email: string,
  tenantSlug?: string | null,
): boolean {
  if (!email || typeof email !== "string") return false;
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedSlug = (tenantSlug || "").trim().toLowerCase();
  const ownerTenant = getKnownAccountOwnerTenant(normalizedEmail);

  // Custom / dynamic emails not bound to a known seeded tenant are validated authoritatively by the backend DB hook
  if (!ownerTenant) {
    return true;
  }

  // Bare domain (no tenant subdomain / query param) hosts the Grace Network demo hub
  if (!normalizedSlug || normalizedSlug === "default") {
    return ownerTenant !== "sachin";
  }

  const targetTenant = normalizedSlug === "head" ? "grace" : normalizedSlug;

  if (ownerTenant === targetTenant) {
    return true;
  }

  // Grace Central Head leadership may oversee affiliated Grace branches (not independent churches like sachin)
  const isGraceNetworkBranch =
    targetTenant === "ktm" ||
    targetTenant === "lalitpur" ||
    targetTenant === "pokhara" ||
    targetTenant === "bhaktapur";
  const isCentralHeadLeadership =
    normalizedEmail === "head@grace.org.np" ||
    normalizedEmail === "pastor@head.org.np" ||
    normalizedEmail === "pastor@grace.org.np";

  if (isGraceNetworkBranch && isCentralHeadLeadership) {
    return true;
  }

  return false;
}

/**
 * Strict authorization check for offline/mock fallback mode when the backend API is unreachable.
 * Ensures arbitrary emails cannot bypass authentication in mock mode.
 */
export function isKnownAccountForMockFallback(
  email: string,
  tenantSlug?: string | null,
): boolean {
  if (!isAccountAuthorizedForTenant(email, tenantSlug)) {
    return false;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedSlug = (tenantSlug || "").trim().toLowerCase();
  const ownerTenant = getKnownAccountOwnerTenant(normalizedEmail);
  if (ownerTenant) {
    return true;
  }
  if (!normalizedSlug || normalizedSlug === "default") {
    return false;
  }
  const targetTenant = normalizedSlug === "head" ? "grace" : normalizedSlug;
  return (
    normalizedEmail.includes(`@${targetTenant}.`) ||
    normalizedEmail.includes(targetTenant)
  );
}

export function resolveUserFromEmail(email: string, tenantSlug?: string | null): ChurchUserSession {
  const normalized = email.trim().toLowerCase();
  if (DEDICATED_ACCOUNTS[normalized]) {
    return DEDICATED_ACCOUNTS[normalized];
  }

  // Creator / Senior Pastor of Sachin Community Church
  if (
    normalized === "thereisamailforme@gmail.com" ||
    normalized.includes("sachin") ||
    tenantSlug === "sachin"
  ) {
    return {
      email: normalized,
      name: "Pastor Sachin",
      role: "CHURCH_HEAD",
      assignedBranchId: "ALL",
      assignedBranchName: "Consolidated Network",
    };
  }

  // Branch-specific resolution before generic roles
  if (normalized.includes("lalitpur")) {
    const isTreasurer = normalized.includes("treasurer");
    return {
      email: normalized,
      name: isTreasurer ? "Lalitpur Branch Treasurer" : "Lalitpur Branch Pastor",
      role: isTreasurer ? "TREASURER" : "BRANCH_HEAD",
      assignedBranchId: "br-lalitpur",
      assignedBranchName: "Lalitpur Grace Fellowship",
    };
  }

  if (normalized.includes("pokhara")) {
    const isTreasurer = normalized.includes("treasurer");
    return {
      email: normalized,
      name: isTreasurer ? "Pokhara Branch Treasurer" : "Pokhara Branch Pastor",
      role: isTreasurer ? "TREASURER" : "BRANCH_HEAD",
      assignedBranchId: "br-pokhara",
      assignedBranchName: "Pokhara Lakeside Branch",
    };
  }

  if (normalized.includes("bhaktapur")) {
    const isTreasurer = normalized.includes("treasurer");
    return {
      email: normalized,
      name: isTreasurer ? "Bhaktapur Branch Treasurer" : "Bhaktapur Branch Pastor",
      role: isTreasurer ? "TREASURER" : "BRANCH_HEAD",
      assignedBranchId: "br-bhaktapur",
      assignedBranchName: "Bhaktapur Outreach Center",
    };
  }

  if (normalized.includes("ktm") || normalized.includes("kathmandu")) {
    const isTreasurer = normalized.includes("treasurer");
    return {
      email: normalized,
      name: isTreasurer ? "Kathmandu Branch Treasurer" : "Kathmandu Branch Pastor",
      role: isTreasurer ? "TREASURER" : "BRANCH_HEAD",
      assignedBranchId: "br-ktm-central",
      assignedBranchName: "Kathmandu Central Hall",
    };
  }

  // Fallback heuristic based on email prefix or keywords
  if (
    normalized.includes("head") ||
    normalized.startsWith("senior") ||
    normalized.startsWith("pastor")
  ) {
    return {
      email: normalized,
      name: "Senior Pastor (Church Head)",
      role: "CHURCH_HEAD",
      assignedBranchId: "ALL",
      assignedBranchName: "Consolidated Network",
    };
  }

  if (normalized.includes("treasurer")) {
    return {
      email: normalized,
      name: "Church Treasurer",
      role: "TREASURER",
      assignedBranchId: "br-ktm-central",
      assignedBranchName: "Kathmandu Central Hall",
    };
  }

  return {
    email: normalized,
    name: "Branch Pastor",
    role: "BRANCH_HEAD",
    assignedBranchId: "br-ktm-central",
    assignedBranchName: "Kathmandu Central Hall",
  };
}

export function getStoredSession(): ChurchUserSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawLocal = window.localStorage.getItem("ck_user_session");
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal);
      // Auto-heal legacy or misattributed session on the Sachin portal
      if (
        parsed.email === "thereisamailforme@gmail.com" ||
        (typeof window !== "undefined" &&
          (window.location.hostname.includes("sachin") ||
            window.location.search.includes("tenant=sachin")) &&
          parsed.role === "BRANCH_HEAD" &&
          parsed.assignedBranchId === "br-ktm-central")
      ) {
        parsed.role = "CHURCH_HEAD";
        parsed.name =
          parsed.name === "Branch Pastor" ? "Pastor Sachin" : parsed.name;
        parsed.assignedBranchId = "ALL";
        parsed.assignedBranchName = "Consolidated Network";
        try {
          window.localStorage.setItem("ck_user_session", JSON.stringify(parsed));
          window.localStorage.setItem("ck_user_role", parsed.role);
          window.localStorage.setItem("ck_user_branch", parsed.assignedBranchId);
        } catch {}
      }
      return parsed;
    }
  } catch {}

  // Parse from cookies if localStorage not present
  if (typeof document !== "undefined" && document.cookie) {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith("ck_user_session="));
    if (match) {
      try {
        const val = decodeURIComponent(match.split("=")[1]);
        return JSON.parse(val);
      } catch {}
    }

    const roleMatch = document.cookie
      .split("; ")
      .find((row) => row.startsWith("ck_user_role="));
    if (roleMatch) {
      const role = roleMatch.split("=")[1] as ChurchUserSession["role"];
      const branchMatch = document.cookie
        .split("; ")
        .find((row) => row.startsWith("ck_user_branch="));
      const branchId = branchMatch ? branchMatch.split("=")[1] : "br-ktm-central";
      return {
        email: "user@grace.org.np",
        name: role === "CHURCH_HEAD" ? "Church Leadership" : "Branch Pastor",
        role: role || "BRANCH_HEAD",
        assignedBranchId: branchId,
        assignedBranchName: "Kathmandu Central Hall",
      };
    }
  }

  return null;
}

export function setStoredSession(session: ChurchUserSession): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem("ck_user_session", JSON.stringify(session));
      window.localStorage.setItem("ck_user_role", session.role);
      window.localStorage.setItem("ck_user_branch", session.assignedBranchId);
      window.localStorage.setItem("ck_user_email", session.email);
      window.localStorage.setItem("ck_user_name", session.name);
    } catch {}
  }

  if (typeof document !== "undefined") {
    const maxAge = 86400; // 24 hours
    document.cookie = `ck_user_session=${encodeURIComponent(
      JSON.stringify(session)
    )}; path=/; max-age=${maxAge}; SameSite=Lax`;
    document.cookie = `ck_user_role=${session.role}; path=/; max-age=${maxAge}; SameSite=Lax`;
    document.cookie = `ck_user_branch=${session.assignedBranchId}; path=/; max-age=${maxAge}; SameSite=Lax`;
  }
}

export function clearStoredSession(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem("ck_user_session");
      window.localStorage.removeItem("ck_user_role");
      window.localStorage.removeItem("ck_user_branch");
      window.localStorage.removeItem("ck_user_email");
      window.localStorage.removeItem("ck_user_name");
    } catch {}
  }

  if (typeof document !== "undefined") {
    const expired = "expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/;";
    document.cookie = `ck_user_session=; ${expired}`;
    document.cookie = `ck_user_role=; ${expired}`;
    document.cookie = `ck_user_branch=; ${expired}`;
    document.cookie = `better-auth.session_token=; ${expired}`;
    document.cookie = `better-auth.session_tenant=; ${expired}`;
  }
}
