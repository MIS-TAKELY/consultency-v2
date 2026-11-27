export interface BranchVisibilityPolicy {
  branchId: string;
  tenantSlug?: string;
  umbrellaVisibility: boolean;
  umbrellaVisibleFields: {
    city?: boolean;
    address?: boolean;
    phone?: boolean;
    email?: boolean;
    memberCount?: boolean;
  };
  headChurch: {
    shareMembers: boolean;      // Default: true (directory is non-sensitive; branch can opt out)
    shareAttendance: boolean;   // Default: false (privacy default)
    shareEvents: boolean;       // Default: false (privacy default)
    shareCareNotes: boolean;    // Default: false (pastoral confidentiality)
    shareFinances: boolean;     // ALWAYS FALSE / LOCKED (sensitive)
  };
  sisterBranches: {
    allowCrossVisibility: boolean; // Default: false (strict silo)
  };
}

export type BranchPolicyUpdates =
  | Partial<BranchVisibilityPolicy["headChurch"]>
  | {
      umbrellaVisibility?: boolean;
      umbrellaVisibleFields?: Partial<BranchVisibilityPolicy["umbrellaVisibleFields"]>;
      headChurch?: Partial<BranchVisibilityPolicy["headChurch"]>;
      sisterBranches?: Partial<BranchVisibilityPolicy["sisterBranches"]>;
    };

// v2: member-directory sharing now defaults to shared, so policies written by the
// previous (default-private) build must not keep hiding live member records.
const STORAGE_KEY = "ck_branch_visibility_policies_v2";

const SLUG_TO_BRANCH_ID: Record<string, string> = {
  ktm: "br-ktm-central",
  lalitpur: "br-lalitpur",
  pokhara: "br-pokhara",
  bhaktapur: "br-bhaktapur",
  sachin: "br-sachin-main",
};

const BRANCH_ID_TO_SLUG: Record<string, string> = {
  "br-ktm-central": "ktm",
  "br-lalitpur": "lalitpur",
  "br-pokhara": "pokhara",
  "br-bhaktapur": "bhaktapur",
  "br-sachin-main": "sachin",
};

export function normalizeBranchKey(key: string): { branchId: string; tenantSlug?: string } {
  if (!key) return { branchId: "br-ktm-central", tenantSlug: "ktm" };
  const lower = key.toLowerCase().trim();
  if (SLUG_TO_BRANCH_ID[lower]) {
    return { branchId: SLUG_TO_BRANCH_ID[lower], tenantSlug: lower };
  }
  if (BRANCH_ID_TO_SLUG[lower]) {
    return { branchId: lower, tenantSlug: BRANCH_ID_TO_SLUG[lower] };
  }
  return { branchId: key };
}

const inMemoryPolicies: Record<string, BranchVisibilityPolicy> = {};
const listeners: Set<() => void> = new Set();

export function getDefaultBranchPolicy(branchIdOrSlug: string): BranchVisibilityPolicy {
  const { branchId, tenantSlug } = normalizeBranchKey(branchIdOrSlug);
  return {
    branchId,
    tenantSlug,
    umbrellaVisibility: false,
    umbrellaVisibleFields: {
      city: false,
      address: false,
      phone: false,
      email: false,
      memberCount: false,
    },
    headChurch: {
      shareMembers: true,
      shareAttendance: false,
      shareEvents: false,
      shareCareNotes: false,
      shareFinances: false, // STRICTLY LOCKED & QUARANTINED
    },
    sisterBranches: {
      allowCrossVisibility: false,
    },
  };
}

function loadFromStorage(): Record<string, BranchVisibilityPolicy> {
  if (typeof window === "undefined") {
    return inMemoryPolicies;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...inMemoryPolicies, ...parsed };
    }
  } catch {}
  return inMemoryPolicies;
}

function persistToStorage(policies: Record<string, BranchVisibilityPolicy>): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(policies));
    } catch {}
  }
}

export function getBranchPolicy(branchIdOrSlug: string): BranchVisibilityPolicy {
  const { branchId, tenantSlug } = normalizeBranchKey(branchIdOrSlug);
  const current = loadFromStorage();

  const existing =
    current[branchId] ||
    (tenantSlug ? current[tenantSlug] : undefined) ||
    current[branchIdOrSlug];

  if (existing) {
    // Enforce that shareFinances is always false regardless of storage tampering
    existing.headChurch.shareFinances = false;
    if (existing.umbrellaVisibility === undefined) {
      existing.umbrellaVisibility = false;
    }
    if (!existing.umbrellaVisibleFields) {
      existing.umbrellaVisibleFields = {
        city: false,
        address: false,
        phone: false,
        email: false,
        memberCount: false,
      };
    }
    existing.branchId = branchId;
    if (tenantSlug) existing.tenantSlug = tenantSlug;
    return existing;
  }

  const defaultPolicy = getDefaultBranchPolicy(branchIdOrSlug);
  current[branchId] = defaultPolicy;
  inMemoryPolicies[branchId] = defaultPolicy;
  if (tenantSlug) {
    current[tenantSlug] = defaultPolicy;
    inMemoryPolicies[tenantSlug] = defaultPolicy;
  }
  persistToStorage(current);
  return defaultPolicy;
}

export function updateBranchPolicy(
  branchIdOrSlug: string,
  updates: BranchPolicyUpdates
): BranchVisibilityPolicy {
  const { branchId, tenantSlug } = normalizeBranchKey(branchIdOrSlug);
  const existing = getBranchPolicy(branchIdOrSlug);

  let updatedHeadChurch = { ...existing.headChurch };
  let updatedSisterBranches = { ...existing.sisterBranches };
  let updatedUmbrellaVisibility = existing.umbrellaVisibility ?? false;
  let updatedUmbrellaVisibleFields = {
    city: false,
    address: false,
    phone: false,
    email: false,
    memberCount: false,
    ...(existing.umbrellaVisibleFields || {}),
  };

  if ("umbrellaVisibility" in updates && updates.umbrellaVisibility !== undefined) {
    updatedUmbrellaVisibility = updates.umbrellaVisibility;
  }
  if ("umbrellaVisibleFields" in updates && updates.umbrellaVisibleFields) {
    updatedUmbrellaVisibleFields = {
      ...updatedUmbrellaVisibleFields,
      ...updates.umbrellaVisibleFields,
    };
  }

  // Check if updates has nested headChurch / sisterBranches keys
  if ("headChurch" in updates || "sisterBranches" in updates) {
    const nested = updates as {
      headChurch?: Partial<BranchVisibilityPolicy["headChurch"]>;
      sisterBranches?: Partial<BranchVisibilityPolicy["sisterBranches"]>;
    };
    if (nested.headChurch) {
      updatedHeadChurch = { ...updatedHeadChurch, ...nested.headChurch };
    }
    if (nested.sisterBranches) {
      updatedSisterBranches = {
        ...updatedSisterBranches,
        ...nested.sisterBranches,
      };
    }
  } else {
    // Flat headChurch updates
    const flat = { ...(updates as Record<string, unknown>) };
    delete flat.umbrellaVisibility;
    delete flat.umbrellaVisibleFields;
    updatedHeadChurch = {
      ...updatedHeadChurch,
      ...(flat as Partial<BranchVisibilityPolicy["headChurch"]>),
    };
  }

  // Branch Finances are ALWAYS quarantined and cannot be shared with Head Church
  updatedHeadChurch.shareFinances = false;

  const newPolicy: BranchVisibilityPolicy = {
    branchId,
    tenantSlug: tenantSlug || existing.tenantSlug,
    umbrellaVisibility: updatedUmbrellaVisibility,
    umbrellaVisibleFields: updatedUmbrellaVisibleFields,
    headChurch: updatedHeadChurch,
    sisterBranches: updatedSisterBranches,
  };

  const all = loadFromStorage();
  all[branchId] = newPolicy;
  inMemoryPolicies[branchId] = newPolicy;
  if (tenantSlug) {
    all[tenantSlug] = newPolicy;
    inMemoryPolicies[tenantSlug] = newPolicy;
  }
  persistToStorage(all);

  listeners.forEach((l) => {
    try {
      l();
    } catch {}
  });

  return newPolicy;
}

export function resetBranchPolicies(): void {
  for (const k in inMemoryPolicies) {
    delete inMemoryPolicies[k];
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }
  listeners.forEach((l) => {
    try {
      l();
    } catch {}
  });
}

export function subscribeBranchPolicy(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
