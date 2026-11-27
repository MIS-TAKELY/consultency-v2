/**
 * Subdomain Tenant Context Utilities for Church Khata Member Portal
 *
 * Extracts tenant slug from subdomains (e.g. "sachin.localhost:3003" -> "sachin")
 * and formats user-friendly church display names with official branding.
 */

/**
 * Strips port, protocol, path, and IPv6 brackets from a host string.
 */
export function stripPort(hostname: string): string {
  if (!hostname) return "";
  let host = hostname.toLowerCase().trim();
  // Strip protocol if present e.g. http:// or https://
  host = host.replace(/^[a-z]+:\/\//, "");
  // Strip path or query if present e.g. /login or ?tenant=ktm
  host = host.split(/[/?#]/)[0];

  // Bracketed IPv6 e.g. [::1]:3003 or [::1]
  if (host.startsWith("[")) {
    return host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  }
  // Unbracketed IPv6 with multiple colons e.g. ::1 or 2001:db8::1
  if ((host.match(/:/g) || []).length > 1) {
    return host;
  }
  // Standard IPv4 or hostname with port e.g. localhost:3003 or sachin.localhost:3003
  return host.replace(/:\d+$/, "");
}

export function extractTenantSlug(hostname: string): string | null {
  const normalized = stripPort(hostname);
  if (
    !normalized ||
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "0:0:0:0:0:0:0:1"
  ) {
    return null;
  }

  // IPv4 addresses are host IPs, not tenant subdomains
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(normalized)) {
    return null;
  }

  const rootDomain = (
    process.env.ROOT_DOMAIN ||
    process.env.NEXT_PUBLIC_ROOT_DOMAIN ||
    ""
  )
    .toLowerCase()
    .trim();

  if (rootDomain) {
    if (normalized === rootDomain) return null;
    if (normalized.endsWith("." + rootDomain)) {
      const sub = normalized.slice(0, -(rootDomain.length + 1)) || null;
      if (sub === "www" || sub === "admin" || sub === "api" || sub === "app") return null;
      return sub;
    }
  }

  if (normalized.endsWith(".localhost")) {
    const sub = normalized.replace(/\.localhost$/, "") || null;
    if (sub === "www" || sub === "admin" || sub === "api" || sub === "app") return null;
    return sub;
  }

  const twoPartTlds = [
    "com.np",
    "org.np",
    "edu.np",
    "gov.np",
    "net.np",
    "co.uk",
    "org.uk",
    "com.au",
  ];
  const isTwoPartTld = twoPartTlds.some((tld) => normalized.endsWith("." + tld));
  const minParts = isTwoPartTld ? 4 : 3;

  const parts = normalized.split(".");
  if (parts.length >= minParts) {
    const sub = parts[0];
    if (sub !== "www" && sub !== "admin" && sub !== "api" && sub !== "app") {
      return sub;
    }
  }

  return null;
}

export function formatTenantName(slug: string | null): string {
  if (!slug || slug === "grace" || slug === "default") {
    return "Grace Community Fellowship";
  }

  if (slug === "head") {
    return "Grace Community Central";
  }

  if (slug === "ktm") {
    return "Kathmandu Central Hall";
  }

  if (slug === "lalitpur") {
    return "Lalitpur Grace Fellowship";
  }

  if (slug === "pokhara") {
    return "Pokhara Lakeside Branch";
  }

  if (slug === "sachin") {
    return "Sachin Community Church";
  }

  const rawWords = slug.split(/[-_.]/).filter(Boolean);
  const filteredWords = rawWords.filter(
    (w) => !["church", "community", "fellowship", "branch"].includes(w.toLowerCase())
  );

  const baseWords = filteredWords.length > 0 ? filteredWords : rawWords;
  const title = baseWords
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

  return `${title} Community Church`;
}

export function formatTenantShortName(slug: string | null): string {
  if (!slug || slug === "grace" || slug === "default") {
    return "Grace Community";
  }

  if (slug === "head") {
    return "Grace Central";
  }

  if (slug === "ktm") {
    return "Kathmandu Central";
  }

  if (slug === "lalitpur") {
    return "Lalitpur Grace";
  }

  if (slug === "pokhara") {
    return "Pokhara Lakeside";
  }

  if (slug === "sachin") {
    return "Sachin Community";
  }

  const full = formatTenantName(slug);
  return full.replace(/\s+Church$/i, "").replace(/\s+Fellowship$/i, "").replace(/\s+Branch$/i, "").trim() || full;
}

export function getTenantInitials(nameOrSlug: string | null): string {
  if (
    !nameOrSlug ||
    nameOrSlug === "grace" ||
    nameOrSlug === "default" ||
    nameOrSlug === "Grace Community" ||
    nameOrSlug === "Grace Community Fellowship"
  ) {
    return "CK";
  }

  const lower = nameOrSlug.toLowerCase().trim();
  if (lower === "ktm") return "KC";
  if (lower === "lalitpur") return "LG";
  if (lower === "pokhara") return "PL";
  if (lower === "head" || lower === "grace community central") return "GC";
  if (lower === "sachin" || lower.startsWith("sachin")) return "SC";

  const clean = nameOrSlug.replace(/Church|Fellowship|Branch/gi, "").trim();
  const words = clean.split(/[\s-_.]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return "CK";
}

const KNOWN_MEMBER_TENANT_ACCOUNTS: Record<string, string[]> = {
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

function getKnownMemberAccountOwnerTenant(normalizedEmail: string): string | null {
  for (const [tenant, emails] of Object.entries(KNOWN_MEMBER_TENANT_ACCOUNTS)) {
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
 * Validates whether an email account is authorized to sign into a given church tenant member portal.
 * Known dedicated/seeded accounts are strictly bounded to their church. Custom/dynamic emails
 * proceed to backend Better Auth verification against PostgreSQL membership records.
 */
export function isAccountAuthorizedForTenant(
  email: string,
  tenantSlug?: string | null,
): boolean {
  if (!email || typeof email !== "string") return false;
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedSlug = (tenantSlug || "").trim().toLowerCase();
  const ownerTenant = getKnownMemberAccountOwnerTenant(normalizedEmail);

  if (!ownerTenant) {
    return true;
  }

  if (!normalizedSlug || normalizedSlug === "default") {
    return ownerTenant !== "sachin";
  }

  const targetTenant = normalizedSlug === "head" ? "grace" : normalizedSlug;

  if (ownerTenant === targetTenant) {
    return true;
  }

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
  const ownerTenant = getKnownMemberAccountOwnerTenant(normalizedEmail);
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


