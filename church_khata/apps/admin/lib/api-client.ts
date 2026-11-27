import {
  TenantRecord,
  TenantDetail,
  TenantBranchRecord,
  TenantUserRecord,
  CredentialActionResponse,
  PlatformMetrics,
  AuditLogItem,
  mockTenants,
  mockPlatformMetrics,
  mockAuditLogs,
  mockSubscriptionPlans,
} from "./mock-admin-data";

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    return ""; // Rely on Next.js rewrite /api/v1/:path* -> NestJS :4005
  }
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (!raw || raw === "undefined" || raw === "null") {
    return "http://localhost:4005";
  }
  return raw.replace(/\/+$/, "");
}

export const API_BASE_URL = getApiBaseUrl();

export function isMockEnabled(): boolean {
  if (typeof process !== "undefined" && process.env.NEXT_PUBLIC_USE_MOCK === "true") {
    return true;
  }
  return false;
}

export function isTestRuntime(): boolean {
  return typeof process !== "undefined" && process.env.NODE_ENV === "test";
}

export function isMockOrTest(): boolean {
  return isMockEnabled() || isTestRuntime();
}

export function shouldStartInLoadingState(): boolean {
  return !isMockEnabled() && !isTestRuntime();
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  fallbackData?: T
): Promise<T> {
  if (isMockEnabled()) {
    return fallbackData as T;
  }

  // Defensively strip redundant /api/v1 prefix if provided
  const cleanEndpoint = endpoint.replace(/^\/?api\/v1\/?/, "/");
  const normalizedEndpoint = cleanEndpoint.startsWith("/") ? cleanEndpoint : `/${cleanEndpoint}`;
  const url = `${getApiBaseUrl()}/api/v1${normalizedEndpoint}`;

  try {
    const headers = new Headers(options.headers || {});
    if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
    if (!headers.has("x-tenant-id")) {
      headers.set("x-tenant-id", process.env.NEXT_PUBLIC_TENANT_ID || "default-tenant");
    }

    const res = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
    });

    if (res.status === 401 || res.status === 403) {
      if (
        typeof window !== "undefined" &&
        !isTestRuntime() &&
        !isMockEnabled()
      ) {
        try {
          document.cookie =
            "better-auth.session_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        } catch {}
        if (!window.location.pathname.startsWith("/login")) {
          const redirectTarget = `${window.location.pathname}${window.location.search}`;
          window.location.href = `/login?redirect=${encodeURIComponent(redirectTarget)}`;
        }
      }
    }

    if (!res.ok) {
      let errorMessage = `API Error: ${res.status} ${res.statusText}`;
      try {
        const errBody = await res.json();
        if (errBody?.message) {
          errorMessage = Array.isArray(errBody.message)
            ? errBody.message.join(", ")
            : String(errBody.message);
        }
      } catch {}

      if (isMockOrTest() && fallbackData !== undefined) {
        console.warn(`[admin api-client] ${url} returned ${res.status}. Falling back to mock dataset.`);
        return fallbackData;
      }
      throw new Error(errorMessage);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (isMockOrTest() && fallbackData !== undefined) {
      console.warn(`[admin api-client] Network error calling ${url}. Falling back to mock dataset.`, err);
      return fallbackData;
    }
    throw err;
  }
}

// ----------------------------------------------------------------------
// Mock tenant detail helpers (used when NEXT_PUBLIC_USE_MOCK=true / tests)
// ----------------------------------------------------------------------
const mockTenantDetails: Record<string, TenantDetail> = {};

export function normalizeTenantBranch(b: any): TenantBranchRecord {
  return {
    id: String(b?.id || ""),
    organizationId: b?.organizationId ? String(b.organizationId) : undefined,
    name: String(b?.name || ""),
    code: String(b?.code || ""),
    city: String(b?.city || ""),
    address: b?.address ? String(b.address) : "",
    phone: b?.phone ? String(b.phone) : "",
    email: b?.email ? String(b.email) : "",
    isMainBranch: Boolean(b?.isMainBranch),
    isActive: b?.isActive !== false,
    parentBranchId: b?.parentBranchId ? String(b.parentBranchId) : null,
    parentBranchName: b?.parentBranchName ? String(b.parentBranchName) : null,
    childrenCount: typeof b?.childrenCount === "number" ? b.childrenCount : 0,
    createdAt: b?.createdAt ?? null,
    updatedAt: b?.updatedAt ?? null,
  };
}

function buildMockTenantDetail(id: string): TenantDetail {
  const base = mockTenants.find((t) => t.id === id) || mockTenants[0];
  const branchCities = ["Kathmandu", "Pokhara", "Lalitpur", "Chitwan", "Dharan"];
  const branchNames = [
    "Main Sanctuary",
    "Pokhara Campus",
    "Lalitpur Outreach",
    "Chitwan Fellowship",
    "Dharan Mission",
  ];
  const count = Math.max(1, Math.min(base.branchesCount, 5));

  const branches: TenantBranchRecord[] = Array.from({ length: count }, (_, index) => {
    const isDaughter = (count >= 3 && index === 2) || (count === 2 && index === 1);
    return {
      id: `branch-${base.id}-${index}`,
      organizationId: base.id,
      name: branchNames[index] || `Branch ${index + 1}`,
      code: index === 0 ? "MAIN-01" : `BR-${String(index + 1).padStart(2, "0")}`,
      city: branchCities[index] || "Kathmandu",
      address: index === 0 ? "Kathmandu Valley" : `${branchCities[index]} district`,
      phone: index === 0 ? base.contactPhone : "+977-1-4000000",
      email: index === 0 ? base.contactEmail : `branch${index + 1}@${base.slug}.org.np`,
      isMainBranch: index === 0,
      isActive: true,
      parentBranchId: isDaughter ? `branch-${base.id}-0` : null,
      parentBranchName: isDaughter ? branchNames[0] : null,
      childrenCount: index === 0 && count > 1 ? 1 : 0,
    };
  });

  const users: TenantUserRecord[] = [
    {
      id: `usr-${base.id}-pastor`,
      name: `Pastor — ${base.name}`,
      email: base.contactEmail || `pastor@${base.slug}.org.np`,
      role: "PASTOR",
      pinConfigured: true,
      needsPasswordChange: false,
      banned: false,
      sessionsCount: 2,
      lastSessionAt: new Date().toISOString(),
      createdAt: base.createdAt,
    },
    {
      id: `usr-${base.id}-treasurer`,
      name: "Church Treasurer",
      email: `treasurer@${base.slug}.org.np`,
      role: "TREASURER",
      pinConfigured: true,
      needsPasswordChange: false,
      banned: false,
      sessionsCount: 1,
      lastSessionAt: new Date(Date.now() - 86400000).toISOString(),
      createdAt: base.createdAt,
    },
  ];

  return {
    ...base,
    customDomain: base.customDomain || "",
    activeSessions: users.reduce((sum, u) => sum + u.sessionsCount, 0),
    branches,
    users,
  };
}

function getMockTenantDetail(id: string): TenantDetail {
  if (!mockTenantDetails[id]) {
    mockTenantDetails[id] = buildMockTenantDetail(id);
  }
  return mockTenantDetails[id];
}

function snapshotTenantDetail(detail: TenantDetail): TenantDetail {
  return {
    ...detail,
    branches: detail.branches.map((branch) => ({ ...branch })),
    users: detail.users.map((user) => ({ ...user })),
  };
}

export function getMockTenantDetailSnapshot(id: string): TenantDetail {
  return snapshotTenantDetail(getMockTenantDetail(id));
}

// ----------------------------------------------------------------------
// Admin Tenants API
// ----------------------------------------------------------------------
export const adminTenantsApi = {
  async getTenants(): Promise<TenantRecord[]> {
    const rawList = await apiFetch<any[]>("/admin/tenants", { method: "GET" }, mockTenants);
    if (!Array.isArray(rawList)) return mockTenants;
    if (rawList.length === 0 && (process.env.NODE_ENV === "test" || process.env.NEXT_PUBLIC_USE_MOCK === "true")) {
      return mockTenants;
    }
    return rawList.map((t: any) => ({
      id: t.id || `ten-${Date.now()}`,
      name: t.name,
      slug: t.slug || t.name.toLowerCase().replace(/\s+/g, "-"),
      denomination: t.denomination || "Independent",
      branchesCount: typeof t.branchesCount === "number" ? t.branchesCount : 1,
      totalMembers: typeof t.totalMembers === "number" ? t.totalMembers : 0,
      subscriptionPlan: t.subscriptionPlan || "STARTER",
      status: t.status || (t.isActive ? "ACTIVE" : "SUSPENDED"),
      createdAt: t.createdAt || new Date().toISOString().split("T")[0],
      contactEmail: t.contactEmail || "",
      contactPhone: t.contactPhone || "",
    }));
  },

  async createTenant(data: {
    name: string;
    slug?: string;
    denomination?: string;
    contactEmail?: string;
    contactPhone?: string;
    subscriptionPlan?: "STARTER" | "GROWTH" | "ENTERPRISE";
  }): Promise<TenantRecord & { emailSent?: boolean; emailRecipient?: string }> {
    const slug = data.slug || data.name.toLowerCase().replace(/\s+/g, "-");
    const mockFallback: TenantRecord = {
      id: `ten-${Date.now()}`,
      name: data.name,
      slug,
      denomination: data.denomination || "Independent",
      branchesCount: 1,
      totalMembers: 0,
      subscriptionPlan: data.subscriptionPlan || "STARTER",
      status: "ACTIVE",
      createdAt: new Date().toISOString().split("T")[0],
      contactEmail: data.contactEmail || "",
      contactPhone: data.contactPhone || "",
    };

    return apiFetch(
      "/admin/tenants",
      {
        method: "POST",
        body: JSON.stringify({
          ...data,
          slug,
        }),
      },
      isMockOrTest() ? mockFallback : undefined
    );
  },

  async updateTenantStatus(
    id: string,
    status: "ACTIVE" | "SUSPENDED"
  ): Promise<TenantRecord> {
    if (isMockOrTest()) {
      getMockTenantDetail(id).status = status;
    }
    const mockFallback: TenantRecord = {
      id,
      name: "Tenant",
      slug: "tenant",
      denomination: "Independent",
      branchesCount: 1,
      totalMembers: 0,
      subscriptionPlan: "STARTER",
      status,
      createdAt: new Date().toISOString().split("T")[0],
      contactEmail: "",
      contactPhone: "",
    };

    return apiFetch(
      `/admin/tenants/${id}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
      isMockOrTest() ? mockFallback : undefined
    );
  },

  async updateTenantPlan(
    id: string,
    plan: "STARTER" | "GROWTH" | "ENTERPRISE"
  ): Promise<TenantRecord> {
    if (isMockOrTest()) {
      getMockTenantDetail(id).subscriptionPlan = plan;
    }
    const mockFallback: TenantRecord = {
      id,
      name: "Tenant",
      slug: "tenant",
      denomination: "Independent",
      branchesCount: 1,
      totalMembers: 0,
      subscriptionPlan: plan,
      status: "ACTIVE",
      createdAt: new Date().toISOString().split("T")[0],
      contactEmail: "",
      contactPhone: "",
    };

    return apiFetch(
      `/admin/tenants/${id}/plan`,
      {
        method: "PATCH",
        body: JSON.stringify({ plan }),
      },
      isMockOrTest() ? mockFallback : undefined
    );
  },

  async getTenant(id: string): Promise<TenantDetail> {
    const detail = await apiFetch<TenantDetail>(
      `/admin/tenants/${encodeURIComponent(id)}`,
      { method: "GET" },
      isMockOrTest() ? snapshotTenantDetail(getMockTenantDetail(id)) : undefined
    );
    return {
      ...detail,
      branches: Array.isArray(detail.branches)
        ? detail.branches.map(normalizeTenantBranch)
        : [],
    };
  },

  async updateTenantProfile(
    id: string,
    data: {
      name?: string;
      denomination?: string;
      contactEmail?: string;
      contactPhone?: string;
      customDomain?: string;
    }
  ): Promise<TenantDetail> {
    const fallback = getMockTenantDetail(id);
    if (isMockOrTest()) {
      Object.assign(fallback, data);
    }

    return apiFetch<TenantDetail>(
      `/admin/tenants/${id}/profile`,
      {
        method: "PATCH",
        body: JSON.stringify(data),
      },
      isMockOrTest() ? snapshotTenantDetail(fallback) : undefined
    );
  },

  async createTenantUser(
    id: string,
    data: { name: string; email: string; role?: string }
  ): Promise<TenantUserRecord & { emailSent?: boolean }> {
    const fallback: TenantUserRecord = {
      id: `usr-${id}-${Date.now()}`,
      name: data.name,
      email: data.email,
      role: data.role || "TREASURER",
      pinConfigured: true,
      needsPasswordChange: true,
      banned: false,
      sessionsCount: 0,
      lastSessionAt: null,
      createdAt: new Date().toISOString().split("T")[0],
    };

    if (isMockOrTest()) {
      getMockTenantDetail(id).users.push(fallback);
    }

    return apiFetch(
      `/admin/tenants/${id}/users`,
      {
        method: "POST",
        body: JSON.stringify(data),
      },
      isMockOrTest() ? { ...fallback, emailSent: true } : undefined
    );
  },

  async resetUserPassword(
    id: string,
    userId: string
  ): Promise<CredentialActionResponse> {
    const user = getMockTenantDetail(id).users.find((u) => u.id === userId);
    return apiFetch(
      `/admin/tenants/${id}/users/${userId}/reset-password`,
      { method: "POST" },
      isMockOrTest()
        ? {
            success: true,
            userId,
            email: user?.email,
            emailSent: true,
            sessionsRevoked: true,
          }
        : undefined
    );
  },

  async resetUserPin(
    id: string,
    userId: string
  ): Promise<CredentialActionResponse> {
    const detail = getMockTenantDetail(id);
    const user = detail.users.find((u) => u.id === userId);
    if (user) {
      user.pinConfigured = true;
    }
    return apiFetch(
      `/admin/tenants/${id}/users/${userId}/reset-pin`,
      { method: "POST" },
      isMockOrTest()
        ? { success: true, userId, email: user?.email, emailSent: true }
        : undefined
    );
  },

  async revokeUserSessions(
    id: string,
    userId: string
  ): Promise<CredentialActionResponse> {
    const detail = getMockTenantDetail(id);
    const user = detail.users.find((u) => u.id === userId);
    const revoked = user?.sessionsCount || 0;
    if (user) {
      user.sessionsCount = 0;
      user.lastSessionAt = null;
      detail.activeSessions = detail.users.reduce((sum, u) => sum + u.sessionsCount, 0);
    }
    return apiFetch(
      `/admin/tenants/${id}/users/${userId}/revoke-sessions`,
      { method: "POST" },
      isMockOrTest() ? { success: true, userId, revoked } : undefined
    );
  },

  async revokeTenantSessions(id: string): Promise<CredentialActionResponse> {
    const detail = getMockTenantDetail(id);
    const revoked = detail.activeSessions;
    detail.users.forEach((u) => {
      u.sessionsCount = 0;
      u.lastSessionAt = null;
    });
    detail.activeSessions = 0;
    return apiFetch(
      `/admin/tenants/${id}/revoke-sessions`,
      { method: "POST" },
      isMockOrTest() ? { success: true, revoked } : undefined
    );
  },

  async createTenantBranch(
    id: string,
    data: {
      name: string;
      code?: string;
      city: string;
      address?: string;
      phone?: string;
      email?: string;
      pastorName?: string;
      pastorEmail?: string;
      parentBranchId?: string | null;
    }
  ): Promise<
    TenantBranchRecord & {
      emailSent?: boolean;
      emailRecipient?: string;
      pastorEmail?: string;
      error?: string;
    }
  > {
    const detail = getMockTenantDetail(id);
    const parent = data.parentBranchId
      ? detail.branches.find((b) => b.id === data.parentBranchId)
      : null;
    const fallback: TenantBranchRecord = {
      id: `branch-${id}-${Date.now()}`,
      organizationId: id,
      name: data.name,
      code: data.code || `BR-${String(detail.branches.length + 1).padStart(2, "0")}`,
      city: data.city,
      address: data.address || "",
      phone: data.phone || "",
      email: data.email || "",
      isMainBranch: false,
      isActive: true,
      parentBranchId: data.parentBranchId || null,
      parentBranchName: parent ? parent.name : null,
      childrenCount: 0,
    };
    if (isMockOrTest()) {
      detail.branches.push(fallback);
      detail.branchesCount = detail.branches.length;
      if (parent) {
        parent.childrenCount = (parent.childrenCount || 0) + 1;
      }
    }
    const raw = await apiFetch<any>(
      `/admin/tenants/${encodeURIComponent(id)}/branches`,
      {
        method: "POST",
        body: JSON.stringify(data),
      },
      isMockOrTest() ? fallback : undefined
    );
    const branch = normalizeTenantBranch(raw);
    return {
      ...branch,
      emailSent: typeof raw?.emailSent === "boolean" ? raw.emailSent : undefined,
      emailRecipient:
        typeof raw?.emailRecipient === "string" ? raw.emailRecipient : undefined,
      pastorEmail:
        typeof raw?.pastor?.email === "string"
          ? raw.pastor.email
          : data.pastorEmail,
      ...(typeof raw?.error === "string" ? { error: raw.error } : {}),
    };
  },

  async updateTenantBranch(
    id: string,
    branchId: string,
    data: {
      name?: string;
      code?: string;
      city?: string;
      address?: string | null;
      phone?: string | null;
      email?: string | null;
      isMainBranch?: boolean;
      isActive?: boolean;
      parentBranchId?: string | null;
    }
  ): Promise<TenantBranchRecord> {
    let fallback: TenantBranchRecord = {
      id: branchId,
      organizationId: id,
      name: data.name?.trim() || "Updated Branch",
      code: data.code?.trim() ? data.code.trim().toUpperCase() : "BR-01",
      city: data.city?.trim() || "",
      address: data.address ?? "",
      phone: data.phone ?? "",
      email: data.email ?? "",
      isMainBranch: Boolean(data.isMainBranch),
      isActive: data.isActive !== false,
      parentBranchId: data.parentBranchId ? data.parentBranchId.trim() : null,
      parentBranchName: null,
      childrenCount: 0,
    };

    if (isMockOrTest()) {
      const detail = getMockTenantDetail(id);
      const target = detail.branches.find((b) => b.id === branchId);
      if (target) {
        if (data.name !== undefined && data.name.trim()) {
          target.name = data.name.trim();
        }
        if (data.code !== undefined && data.code.trim()) {
          target.code = data.code.trim().toUpperCase();
        }
        if (data.city !== undefined) {
          target.city = data.city.trim();
        }
        if (data.address !== undefined) {
          target.address = data.address === null ? "" : data.address;
        }
        if (data.phone !== undefined) {
          target.phone = data.phone === null ? "" : data.phone;
        }
        if (data.email !== undefined) {
          target.email = data.email === null ? "" : data.email;
        }
        if (data.isMainBranch !== undefined) {
          target.isMainBranch = Boolean(data.isMainBranch);
        }
        if (data.isActive !== undefined) {
          target.isActive = Boolean(data.isActive);
        }
        if (data.parentBranchId !== undefined) {
          if (data.parentBranchId === null || data.parentBranchId.trim() === "") {
            target.parentBranchId = null;
            target.parentBranchName = null;
          } else {
            const nextParentId = data.parentBranchId.trim();
            const parent = detail.branches.find((b) => b.id === nextParentId);
            target.parentBranchId = nextParentId;
            target.parentBranchName = parent ? parent.name : null;
          }
        }
        detail.branches.forEach((b) => {
          if (b.parentBranchId === branchId) {
            b.parentBranchName = target.name;
          }
        });
        detail.branches.forEach((b) => {
          b.childrenCount = detail.branches.filter(
            (c) => c.parentBranchId === b.id
          ).length;
        });
        fallback = { ...target };
      }
    }

    const raw = await apiFetch<any>(
      `/admin/tenants/${encodeURIComponent(id)}/branches/${encodeURIComponent(branchId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(data),
      },
      isMockOrTest() ? fallback : undefined
    );
    return normalizeTenantBranch(raw);
  },

  async deleteTenant(id: string): Promise<{ success: boolean; id: string }> {
    if (isMockOrTest()) {
      const detail = getMockTenantDetail(id);
      detail.status = "ARCHIVED";
      detail.activeSessions = 0;
      detail.users.forEach((u) => {
        u.sessionsCount = 0;
        u.lastSessionAt = null;
      });
    }
    return apiFetch(
      `/admin/tenants/${id}`,
      {
        method: "DELETE",
      },
      isMockOrTest() ? { success: true, id, status: "ARCHIVED" } : undefined
    );
  },
};

// ----------------------------------------------------------------------
// Admin Platform Metrics API
// ----------------------------------------------------------------------
export const adminMetricsApi = {
  async getMetrics(): Promise<PlatformMetrics> {
    return apiFetch<PlatformMetrics>("/admin/metrics", { method: "GET" }, mockPlatformMetrics);
  },
};

// ----------------------------------------------------------------------
// Admin Security Audit Logs API
// ----------------------------------------------------------------------
export const adminAuditLogsApi = {
  async getAuditLogs(): Promise<AuditLogItem[]> {
    return apiFetch<AuditLogItem[]>("/admin/audit-logs", { method: "GET" }, mockAuditLogs);
  },

  exportCsv(logs: AuditLogItem[]) {
    const headers = ["ID", "Timestamp (UTC)", "Actor", "Role", "Tenant Scope", "Action", "IP Address", "Status"];
    const rows = logs.map((l) => [
      `"${l.id}"`,
      `"${l.timestamp}"`,
      `"${l.actorName.replace(/"/g, '""')}"`,
      `"${l.actorRole}"`,
      `"${l.tenantName.replace(/"/g, '""')}"`,
      `"${l.action}"`,
      `"${l.ipAddress}"`,
      `"${l.status}"`,
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    if (typeof window === "undefined") {
      return csvContent;
    }

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `church-khata-audit-trail-${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return csvContent;
  },
};

// ----------------------------------------------------------------------
// Admin Subscriptions API
// ----------------------------------------------------------------------
export const adminSubscriptionsApi = {
  async getSubscriptions() {
    return apiFetch(
      "/admin/subscriptions",
      { method: "GET" },
      {
        plans: mockSubscriptionPlans.map((p) => ({
          ...p,
          activeSubscribers: p.id === "plan-growth" ? 1 : 0,
        })),
        totalMrr: mockPlatformMetrics.mrr,
        mrrCurrency: mockPlatformMetrics.mrrCurrency,
        activeSubscribersCount: mockPlatformMetrics.activeTenants,
      }
    );
  },
};

// ----------------------------------------------------------------------
// Admin Platform Settings API
// ----------------------------------------------------------------------
export const adminSettingsApi = {
  async getSettings(): Promise<{
    maintenanceMode: boolean;
    announcement: string;
    backupsHealthy: boolean;
    lastSnapshot: string;
  }> {
    return apiFetch(
      "/admin/settings",
      { method: "GET" },
      {
        maintenanceMode: false,
        announcement: "Scheduled maintenance window on Saturday 02:00-03:00 AM NPT.",
        backupsHealthy: true,
        lastSnapshot: new Date().toISOString(),
      }
    );
  },

  async updateSettings(data: {
    maintenanceMode?: boolean;
    announcement?: string;
  }) {
    return apiFetch(
      "/admin/settings",
      {
        method: "POST",
        body: JSON.stringify(data),
      },
      isMockOrTest()
        ? {
            maintenanceMode: data.maintenanceMode ?? false,
            announcement: data.announcement ?? "",
            backupsHealthy: true,
            lastSnapshot: new Date().toISOString(),
          }
        : undefined
    );
  },
};

// Unified export
export const adminApiClient = {
  tenants: adminTenantsApi,
  metrics: adminMetricsApi,
  auditLogs: adminAuditLogsApi,
  subscriptions: adminSubscriptionsApi,
  settings: adminSettingsApi,
};

export default adminApiClient;
