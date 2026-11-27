export interface FinancialCategory {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  defaultFundId?: string;
  defaultFundName?: string;
  description?: string;
  isSystem?: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export const DEFAULT_INCOME_PRESETS: FinancialCategory[] = [
  {
    id: "cat-inc-01",
    name: "Sunday Service Offering",
    type: "INCOME",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Regular weekly service basket collection",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-inc-02",
    name: "Tithes & Regular Giving",
    type: "INCOME",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Member personal 10% monthly tithe commitments",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-inc-03",
    name: "Thanksgiving Offering",
    type: "INCOME",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Gratitude, birthday, and special family milestone gifts",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-inc-04",
    name: "Building Pledge & Donation",
    type: "INCOME",
    defaultFundId: "fund-bld",
    defaultFundName: "Building Project Fund",
    description: "Designated contributions for land, building, and physical expansion",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-inc-05",
    name: "Missions Offering",
    type: "INCOME",
    defaultFundId: "fund-mis",
    defaultFundName: "Missions & Outreach",
    description: "Church planting, missionary support, and outreach projects",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-inc-06",
    name: "Youth Ministry Offering",
    type: "INCOME",
    defaultFundId: "fund-yth",
    defaultFundName: "Youth Fellowship Fund",
    description: "Youth camps, music ministry, and youth retreats",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-inc-07",
    name: "Special / Other Donation",
    type: "INCOME",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Non-recurring or unspecified member gifts",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export const DEFAULT_EXPENSE_PRESETS: FinancialCategory[] = [
  {
    id: "cat-exp-01",
    name: "Facilities & Rent",
    type: "EXPENSE",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Hall leasing, monthly room rent, and venue charges",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-exp-02",
    name: "Utilities & Electricity",
    type: "EXPENSE",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "NEA electricity, drinking water, and internet connectivity bills",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-exp-03",
    name: "Sound & Musical Equipment",
    type: "EXPENSE",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Microphones, amplifiers, cables, and instrument maintenance",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-exp-04",
    name: "Pastoral Honorarium & Stipend",
    type: "EXPENSE",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Pastoral support, ministry allowances, and guest preacher honorariums",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-exp-05",
    name: "Sunday School & Youth Supplies",
    type: "EXPENSE",
    defaultFundId: "fund-yth",
    defaultFundName: "Youth Fellowship Fund",
    description: "Children curriculum, stationery, and youth study materials",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-exp-06",
    name: "Fellowship & Refreshments",
    type: "EXPENSE",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Tea, snacks, love feast ingredients, and post-service fellowship",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-exp-07",
    name: "Benevolence & Emergency Care",
    type: "EXPENSE",
    defaultFundId: "fund-wlf",
    defaultFundName: "Benevolence / Welfare Fund",
    description: "Medical support for needy members, bereavement aid, and distress relief",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "cat-exp-08",
    name: "Church Hall Maintenance",
    type: "EXPENSE",
    defaultFundId: "fund-gen",
    defaultFundName: "General Operating Fund",
    description: "Hardware repairs, plumbing, painting, and cleaning consumables",
    isSystem: true,
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

const STORAGE_KEY = "church_khata_financial_categories";

// In-memory fallback
let inMemoryCategories: FinancialCategory[] = [
  ...DEFAULT_INCOME_PRESETS,
  ...DEFAULT_EXPENSE_PRESETS,
];

// Event listener registry for reactivity in browser
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {}
  });
}

export function subscribeCategories(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCategories(): FinancialCategory[] {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          inMemoryCategories = parsed;
          return parsed;
        }
      }
    } catch {}
  }
  return [...inMemoryCategories];
}

function persistCategories(categories: FinancialCategory[]) {
  inMemoryCategories = categories;
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
    } catch {}
  }
  notifyListeners();
}

export function getActiveCategories(type?: "INCOME" | "EXPENSE"): FinancialCategory[] {
  const all = getCategories();
  return all.filter((c) => c.isActive && (!type || c.type === type));
}

export function saveCategory(
  category: Omit<FinancialCategory, "id" | "createdAt">
): FinancialCategory {
  const current = getCategories();
  // Check for duplicate name under same type
  const existing = current.find(
    (c) =>
      c.type === category.type &&
      c.name.trim().toLowerCase() === category.name.trim().toLowerCase()
  );
  if (existing) {
    if (!existing.isActive) {
      return updateCategory(existing.id, { isActive: true });
    }
    return existing;
  }

  const newCategory: FinancialCategory = {
    ...category,
    id: `cat-custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    createdAt: new Date().toISOString(),
  };

  persistCategories([...current, newCategory]);
  return newCategory;
}

export function updateCategory(
  id: string,
  updates: Partial<FinancialCategory>
): FinancialCategory {
  const current = getCategories();
  const index = current.findIndex((c) => c.id === id);
  if (index === -1) {
    throw new Error(`Category not found with id: ${id}`);
  }
  const updated: FinancialCategory = {
    ...current[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  const newList = [...current];
  newList[index] = updated;
  persistCategories(newList);
  return updated;
}

export function deleteCategory(id: string): void {
  const current = getCategories();
  persistCategories(current.filter((c) => c.id !== id));
}

export function resetToDefaultCategories(): FinancialCategory[] {
  const defaults = [...DEFAULT_INCOME_PRESETS, ...DEFAULT_EXPENSE_PRESETS];
  persistCategories(defaults);
  return defaults;
}

