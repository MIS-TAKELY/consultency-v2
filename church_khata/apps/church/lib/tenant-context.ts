/**
 * Subdomain Tenant Context Utilities for Church Khata
 *
 * Extracts tenant slug from subdomains (e.g. "sachin.localhost:3002" -> "sachin")
 * and formats user-friendly church display names with official branding.
 */

export interface BranchTenantMeta {
  slug: string;
  name: string;
  shortName: string;
  initials: string;
  city: string;
  isHeadChurch: boolean;
  isBranch: boolean;
  branchCode?: string;
  branchId?: string;
  parentSlug: string | null;
  parentName: string | null;
  customDomain?: string;
}

export const BRANCH_TENANT_REGISTRY: Record<string, BranchTenantMeta> = {
  head: {
    slug: "head",
    name: "Grace Community Central",
    shortName: "Grace Central",
    initials: "GC",
    city: "Kathmandu",
    isHeadChurch: true,
    isBranch: false,
    branchCode: "HEAD-01",
    branchId: "ALL",
    parentSlug: null,
    parentName: null,
    customDomain: "head.localhost:3002",
  },
  grace: {
    slug: "grace",
    name: "Grace Community Central",
    shortName: "Grace Central",
    initials: "GC",
    city: "Kathmandu",
    isHeadChurch: true,
    isBranch: false,
    branchCode: "HEAD-01",
    branchId: "ALL",
    parentSlug: null,
    parentName: null,
    customDomain: "head.localhost:3002",
  },
  ktm: {
    slug: "ktm",
    name: "Kathmandu Central Hall",
    shortName: "Kathmandu Central",
    initials: "KC",
    city: "Kathmandu",
    isHeadChurch: false,
    isBranch: true,
    branchCode: "KTM-01",
    branchId: "br-ktm-central",
    parentSlug: "head",
    parentName: "Grace Community Central",
    customDomain: "ktm.localhost:3002",
  },
  lalitpur: {
    slug: "lalitpur",
    name: "Lalitpur Grace Fellowship",
    shortName: "Lalitpur Grace",
    initials: "LG",
    city: "Lalitpur",
    isHeadChurch: false,
    isBranch: true,
    branchCode: "LAL-01",
    branchId: "br-lalitpur",
    parentSlug: "head",
    parentName: "Grace Community Central",
    customDomain: "lalitpur.localhost:3002",
  },
  pokhara: {
    slug: "pokhara",
    name: "Pokhara Lakeside Branch",
    shortName: "Pokhara Lakeside",
    initials: "PL",
    city: "Pokhara",
    isHeadChurch: false,
    isBranch: true,
    branchCode: "POK-01",
    branchId: "br-pokhara",
    parentSlug: "head",
    parentName: "Grace Community Central",
    customDomain: "pokhara.localhost:3002",
  },
  bhaktapur: {
    slug: "bhaktapur",
    name: "Bhaktapur Outreach Center",
    shortName: "Bhaktapur Center",
    initials: "BC",
    city: "Bhaktapur",
    isHeadChurch: false,
    isBranch: true,
    branchCode: "BHK-01",
    branchId: "br-bhaktapur",
    parentSlug: "head",
    parentName: "Grace Community Central",
    customDomain: "bhaktapur.localhost:3002",
  },
  sachin: {
    slug: "sachin",
    name: "Sachin Community Church",
    shortName: "Sachin Community",
    initials: "SC",
    city: "Kathmandu",
    isHeadChurch: true,
    isBranch: false,
    branchCode: "MAIN-01",
    branchId: "br-sachin-main",
    parentSlug: null,
    parentName: null,
    customDomain: "sachin.localhost:3002",
  },
};

/**
 * Returns registered metadata for known branch and head church tenants.
 */
export function getBranchTenantMeta(slug: string | null | undefined): BranchTenantMeta | null {
  if (!slug) return null;
  const normalized = slug.toLowerCase().trim();
  return BRANCH_TENANT_REGISTRY[normalized] || null;
}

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

  // Bracketed IPv6 e.g. [::1]:3002 or [::1]
  if (host.startsWith("[")) {
    return host.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  }
  // Unbracketed IPv6 with multiple colons e.g. ::1 or 2001:db8::1
  if ((host.match(/:/g) || []).length > 1) {
    return host;
  }
  // Standard IPv4 or hostname with port e.g. localhost:3002 or sachin.localhost:3002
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

  // Check known custom domains mapped in registry
  for (const meta of Object.values(BRANCH_TENANT_REGISTRY)) {
    if (meta.customDomain && stripPort(meta.customDomain) === normalized) {
      return meta.slug;
    }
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
  // Requires at least minParts segments (e.g. "sachin.example.com" -> 3, "sachin.church.org.np" -> 4)
  if (parts.length >= minParts) {
    const sub = parts[0];
    if (sub !== "www" && sub !== "admin" && sub !== "api" && sub !== "app") {
      return sub;
    }
  }

  return null;
}

export function formatTenantName(slug: string | null): string {
  if (!slug || slug === "default") {
    return "Grace Community Fellowship";
  }

  if (slug === "grace") {
    return "Grace Community Fellowship";
  }

  const meta = getBranchTenantMeta(slug);
  if (meta) {
    return meta.name;
  }

  const rawWords = slug.split(/[-_.]/).filter(Boolean);
  // Filter out redundant "church", "community", "fellowship", "branch" words from the base name
  const filteredWords = rawWords.filter(
    (w) => !["church", "community", "fellowship", "branch"].includes(w.toLowerCase())
  );

  const baseWords = filteredWords.length > 0 ? filteredWords : rawWords;
  const title = baseWords
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

  return `${title} Community Church`;
}

/**
 * Formats a short display name for sidebar, navigation header, and breadcrumbs.
 * e.g. "ktm" -> "Kathmandu Central"
 * e.g. "lalitpur" -> "Lalitpur Grace"
 * e.g. "pokhara" -> "Pokhara Lakeside"
 * e.g. "head" -> "Grace Central"
 * e.g. "sachin" -> "Sachin Community"
 * e.g. null -> "Grace Community"
 */
export function formatTenantShortName(slug: string | null): string {
  if (!slug || slug === "grace" || slug === "default") {
    return "Grace Community";
  }

  const meta = getBranchTenantMeta(slug);
  if (meta) {
    return meta.shortName;
  }

  const full = formatTenantName(slug);
  return full.replace(/\s+Church$/i, "").replace(/\s+Fellowship$/i, "").replace(/\s+Branch$/i, "").trim() || full;
}

export interface TenantBranchOption {
  id: string;
  name: string;
  city: string;
  isMain: boolean;
}

/**
 * Returns branches tailored to the active tenant.
 * For Grace Community (head/grace/default), returns standard regional branches.
 * For Sachin Community Church, returns the dedicated Main Sanctuary.
 */
export function getTenantBranches(slug: string | null | undefined): TenantBranchOption[] {
  if (!slug || slug === "default" || slug === "grace" || slug === "head") {
    return [
      { id: "br-ktm-central", name: "Kathmandu Central Hall", city: "Kathmandu", isMain: true },
      { id: "br-lalitpur", name: "Lalitpur Grace Fellowship", city: "Lalitpur", isMain: false },
      { id: "br-bhaktapur", name: "Bhaktapur Outreach Center", city: "Bhaktapur", isMain: false },
      { id: "br-pokhara", name: "Pokhara Lakeside Branch", city: "Pokhara", isMain: false },
    ];
  }

  const normalized = slug.toLowerCase().trim();
  if (normalized === "sachin") {
    return [
      { id: "br-sachin-main", name: "Main Sanctuary", city: "Kathmandu", isMain: true },
    ];
  }

  const meta = getBranchTenantMeta(normalized);
  if (meta) {
    if (meta.isHeadChurch) {
      return [
        {
          id: meta.branchId || `br-${meta.slug}-main`,
          name: "Main Sanctuary",
          city: meta.city || "Kathmandu",
          isMain: true,
        },
      ];
    }
    return [
      {
        id: meta.branchId || `br-${meta.slug}`,
        name: meta.name,
        city: meta.city || "Kathmandu",
        isMain: false,
      },
    ];
  }

  return [
    {
      id: `br-${normalized}-main`,
      name: "Main Sanctuary",
      city: "Kathmandu",
      isMain: true,
    },
  ];
}

export const SEEDED_SACHIN_FUNDS = [
  {
    id: "fund-sachin-gen",
    name: "General Operating Fund",
    code: "fund-gen",
    type: "UNRESTRICTED" as const,
    currentBalance: 150000,
    budgetAmount: 500000,
    color: "#4F46E5",
  },
  {
    id: "fund-sachin-bld",
    name: "Building Project Fund",
    code: "fund-bld",
    type: "RESTRICTED" as const,
    currentBalance: 450000,
    budgetAmount: 2000000,
    color: "#059669",
  },
  {
    id: "fund-sachin-mis",
    name: "Missions & Outreach",
    code: "fund-mis",
    type: "RESTRICTED" as const,
    currentBalance: 75000,
    budgetAmount: 300000,
    color: "#D97706",
  },
];

/**
 * Returns two-letter brand initials for tenant avatar badge.
 * e.g. "ktm" -> "KC"
 * e.g. "lalitpur" -> "LG"
 * e.g. "pokhara" -> "PL"
 * e.g. "head" -> "GC"
 * e.g. "sachin" or "Sachin Community" -> "SC"
 * e.g. null or "Grace Community" -> "CK"
 */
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
  const meta = getBranchTenantMeta(lower);
  if (meta) {
    return meta.initials;
  }

  if (lower === "head" || lower === "grace community central" || lower === "grace central") {
    return "GC";
  }

  if (nameOrSlug === "sachin" || lower.startsWith("sachin")) {
    return "SC";
  }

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
