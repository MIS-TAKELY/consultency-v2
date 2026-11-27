import {
  MemberGivingItem,
  MemberDutyItem,
  MemberSession,
  mockMemberSession,
  mockGivingHistory,
  requestRosterSwap as mockRequestRosterSwap,
  initiateDigitalOffering as mockInitiateDigitalOffering,
} from "./mock-member-portal-data";
import { extractTenantSlug } from "./tenant-context";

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

export function isMockOrTest(): boolean {
  if (isMockEnabled()) return true;
  if (typeof window === "undefined" && typeof process !== "undefined" && process.env.NODE_ENV === "test") {
    return true;
  }
  return false;
}

export function shouldStartInLoadingState(): boolean {
  return !isMockEnabled() && (typeof process === "undefined" || process.env.NODE_ENV !== "test");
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
    const hostSlug =
      typeof window !== "undefined" ? extractTenantSlug(window.location.hostname) : null;
    const activeTenant = hostSlug || process.env.NEXT_PUBLIC_TENANT_ID || "default-tenant";

    if (!headers.has("x-tenant-id")) {
      headers.set("x-tenant-id", activeTenant);
    }
    if (hostSlug && !headers.has("x-tenant-slug")) {
      headers.set("x-tenant-slug", hostSlug);
    }
    if (!headers.has("x-branch-id")) {
      headers.set("x-branch-id", process.env.NEXT_PUBLIC_BRANCH_ID || "default-branch");
    }

    const res = await fetch(url, {
      ...options,
      headers,
      credentials: "include",
    });

    if (!res.ok) {
      if (fallbackData !== undefined) {
        console.warn(`[member api-client] ${url} returned ${res.status}. Falling back to mock dataset.`);
        return fallbackData;
      }
      throw new Error(`API Error: ${res.status} ${res.statusText}`);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (fallbackData !== undefined) {
      console.warn(`[member api-client] Network error calling ${url}. Falling back to mock dataset.`, err);
      return fallbackData;
    }
    throw err;
  }
}

// ----------------------------------------------------------------------
// Normalization Helpers
// ----------------------------------------------------------------------
export function normalizeMemberDuty(raw: any): MemberDutyItem {
  const roleDisplay: Record<string, string> = {
    PREACHER: "Preacher / Speaker",
    WORSHIP_LEADER: "Worship Leader",
    MUSICIAN: "Keyboard / Guitarist",
    USHER: "Usher & Greeter",
    AV_MEDIA: "A/V & Projection",
    WELCOME: "Welcome Desk",
  };

  const statusMap: Record<string, "ASSIGNED" | "SWAP_REQUESTED" | "COMPLETED"> = {
    CONFIRMED: "ASSIGNED",
    ASSIGNED: "ASSIGNED",
    SWAP_REQUESTED: "SWAP_REQUESTED",
    SWAP_COMPLETED: "COMPLETED",
    COMPLETED: "COMPLETED",
  };

  return {
    id: raw.id || `duty-${Date.now()}`,
    serviceName: raw.serviceName || "Saturday Main Worship Gathering",
    role: raw.role || roleDisplay[raw.roleName] || raw.roleName || "Volunteer",
    dateBs: raw.dateBs || raw.serviceDateBs || "2083-08-13",
    dateAd: raw.dateAd || raw.serviceDate || "2026-11-28",
    status: statusMap[raw.status] || "ASSIGNED",
    swapWithMemberName: raw.swapWithMemberName || undefined,
    swapReason: raw.swapReason || undefined,
  };
}

// ----------------------------------------------------------------------
// Member Portal Giving API
// ----------------------------------------------------------------------
export const memberGivingApi = {
  async getGivingSummary(memberId: string = "mem-101"): Promise<{
    ytdGiving: number;
    receipts: MemberGivingItem[];
  }> {
    const totalYtd = mockGivingHistory.reduce((sum, g) => sum + g.amount, 0);
    const fallback = {
      ytdGiving: totalYtd,
      receipts: mockGivingHistory,
    };

    const res = await apiFetch<any>(
      `/member-portal/giving-summary?memberId=${encodeURIComponent(memberId)}`,
      { method: "GET" },
      fallback
    );

    if (!res) return fallback;

    const receipts = Array.isArray(res.receipts)
      ? res.receipts.map((r: any) => ({
          id: r.id || `g-${Date.now()}`,
          receiptNumber: r.receiptNumber || `REC-${r.id || Date.now()}`,
          dateBs: r.dateBs || "2083-08-01",
          fundName: r.fundName || "General Operating Fund",
          amount: typeof r.amount === "number" ? r.amount : parseFloat(r.amount || "0") || 0,
          paymentMethod: r.paymentMethod || "FONEPAY_QR",
        }))
      : mockGivingHistory;

    const ytdGiving =
      typeof res.ytdGiving === "number"
        ? res.ytdGiving
        : receipts.reduce((sum: number, g: any) => sum + g.amount, 0);

    return { ytdGiving, receipts };
  },

  async initiateDigitalOffering(
    amount: number,
    fundName: string,
    gateway: "FONEPAY_QR" | "ESEWA" | "KHALTI" = "FONEPAY_QR"
  ) {
    const fallback = mockInitiateDigitalOffering(amount, fundName, gateway);

    return apiFetch(
      "/member-portal/digital-offering-qr",
      {
        method: "POST",
        body: JSON.stringify({
          amount,
          fundName,
          method: gateway,
        }),
      },
      fallback
    );
  },
};

// ----------------------------------------------------------------------
// Member Portal Duty Rosters API
// ----------------------------------------------------------------------
export const memberRosterApi = {
  async getMyDuties(memberId: string = "mem-101"): Promise<MemberDutyItem[]> {
    const rawList = await apiFetch<any[]>(
      `/member-portal/duties?memberId=${encodeURIComponent(memberId)}`,
      { method: "GET" },
      mockMemberSession.duties
    );
    if (!Array.isArray(rawList)) return mockMemberSession.duties;
    return rawList.map(normalizeMemberDuty);
  },

  async requestRosterSwap(dutyId: string, swapWithMemberName: string, reason: string) {
    const fallback = mockRequestRosterSwap(dutyId, swapWithMemberName, reason);

    return apiFetch(
      "/member-portal/duty-swap",
      {
        method: "POST",
        body: JSON.stringify({
          dutyId,
          swapWithMemberName,
          reason,
        }),
      },
      fallback
    );
  },

  async requestDutySwap(dutyId: string, swapWithMemberName: string, reason: string) {
    return this.requestRosterSwap(dutyId, swapWithMemberName, reason);
  },
};

// ----------------------------------------------------------------------
// Member Relocation & Transfer API
// ----------------------------------------------------------------------
export const memberTransferApi = {
  async applyTransfer(payload: {
    memberId?: string;
    destBranch: string;
    reason: string;
  }) {
    const fallback = {
      id: `tr-${Date.now()}`,
      status: "REQUESTED",
      sourceBranch: "Kathmandu Central Hall",
      destBranch: payload.destBranch,
      reason: payload.reason,
      createdAt: new Date().toISOString(),
      message: "Transfer application submitted and routed to senior pastor for clearance.",
    };

    const res = await apiFetch<any>(
      "/transfers",
      {
        method: "POST",
        body: JSON.stringify({
          memberId: payload.memberId || "mem-101",
          destinationBranchId: payload.destBranch,
          destinationBranchName: payload.destBranch,
          reason: payload.reason,
          status: "REQUESTED",
        }),
      },
      fallback
    );

    return {
      ...res,
      destBranch: res?.destBranch || res?.destinationBranchName || res?.destinationBranchId || payload.destBranch,
    };
  },
};

// ----------------------------------------------------------------------
// Member Profile & Session API
// ----------------------------------------------------------------------
export const memberProfileApi = {
  async getMe(memberId: string = "mem-101"): Promise<MemberSession> {
    const raw = await apiFetch<any>(
      `/member-portal/me?memberId=${encodeURIComponent(memberId)}`,
      { method: "GET" },
      mockMemberSession
    );
    return {
      ...raw,
      fullName: raw.fullName || raw.name || mockMemberSession.name,
      name: raw.name || raw.fullName || mockMemberSession.name,
      attendanceStreak: raw.attendanceStreak ?? raw.consecutiveSundaysAttended ?? 8,
      consecutiveSundaysAttended: raw.consecutiveSundaysAttended ?? raw.attendanceStreak ?? 8,
      duties: raw.duties || mockMemberSession.duties,
    };
  },

  async updateProfile(data: { phone?: string; dataSharingConsent?: boolean; memberId?: string }) {
    return apiFetch(
      "/member-portal/profile",
      {
        method: "PATCH",
        body: JSON.stringify(data),
      },
      {
        phone: data.phone || mockMemberSession.phone,
        dataSharingConsent: data.dataSharingConsent ?? true,
      }
    );
  },
};

// ----------------------------------------------------------------------
// Member Family Kinship API
// ----------------------------------------------------------------------
export const memberFamilyApi = {
  async getFamily(memberId: string = "mem-101") {
    const fallback = {
      householdName: "Gurung Household",
      members: [
        {
          id: "mem-101",
          fullName: "Barnabas Gurung (You)",
          relationship: "HEAD",
          membershipStatus: "ACTIVE",
          branchName: "Kathmandu Central Hall",
          isRelocated: false,
        },
        {
          id: "mem-102",
          fullName: "Priscilla Gurung",
          relationship: "SPOUSE",
          membershipStatus: "ACTIVE",
          branchName: "Kathmandu Central Hall",
          isRelocated: false,
        },
        {
          id: "mem-103",
          fullName: "Timothy Gurung",
          relationship: "SON",
          membershipStatus: "TRANSFERRED",
          branchName: "Pokhara Lakeside Branch",
          isRelocated: true,
          relocatedBranchName: "Pokhara Lakeside Branch",
        },
        {
          id: "mem-104",
          fullName: "Grace Gurung",
          relationship: "DAUGHTER",
          membershipStatus: "ACTIVE",
          branchName: "Kathmandu Central Hall",
          isRelocated: false,
        },
      ],
    };

    return apiFetch<any>(
      `/member-portal/family?memberId=${encodeURIComponent(memberId)}`,
      { method: "GET" },
      fallback
    );
  },
};

// ----------------------------------------------------------------------
// Umbrella Directory & Privacy Visibility API
// ----------------------------------------------------------------------
export interface UmbrellaDirectoryBranch {
  id: string;
  name: string;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface UmbrellaDirectoryMember {
  id: string;
  fullName: string;
  branchId: string;
  branchName: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  churchRole?: string | null;
}

export interface UmbrellaDirectoryData {
  umbrella: {
    headChurchId: string;
    headChurchName: string;
  } | null;
  branches: UmbrellaDirectoryBranch[];
  members: UmbrellaDirectoryMember[];
}

export interface MemberVisibilitySettings {
  umbrellaVisibility: boolean;
  umbrellaVisibleFields: {
    phone?: boolean;
    email?: boolean;
    address?: boolean;
    churchRole?: boolean;
  };
}

export const memberUmbrellaApi = {
  async getDirectory(): Promise<UmbrellaDirectoryData> {
    const fallback: UmbrellaDirectoryData = {
      umbrella: {
        headChurchId: "org-head-central",
        headChurchName: "Central Head Church",
      },
      branches: [],
      members: [],
    };

    return apiFetch<UmbrellaDirectoryData>(
      "/umbrella/directory",
      { method: "GET" },
      fallback
    );
  },

  async getMemberVisibility(memberId: string = "mem-101"): Promise<MemberVisibilitySettings> {
    const fallback: MemberVisibilitySettings = {
      umbrellaVisibility: false,
      umbrellaVisibleFields: {
        phone: false,
        email: false,
        address: false,
        churchRole: false,
      },
    };

    return apiFetch<MemberVisibilitySettings>(
      "/umbrella/visibility/member",
      {
        method: "GET",
        headers: {
          "x-member-id": memberId,
        },
      },
      fallback
    );
  },

  async updateMemberVisibility(payload: {
    memberId?: string;
    umbrellaVisibility: boolean;
    umbrellaVisibleFields?: {
      phone?: boolean;
      email?: boolean;
      address?: boolean;
      churchRole?: boolean;
    };
  }): Promise<MemberVisibilitySettings> {
    const memberId = payload.memberId || "mem-101";
    const fallback: MemberVisibilitySettings = {
      umbrellaVisibility: payload.umbrellaVisibility,
      umbrellaVisibleFields: payload.umbrellaVisibleFields || {},
    };

    return apiFetch<MemberVisibilitySettings>(
      "/umbrella/visibility/member",
      {
        method: "PUT",
        headers: {
          "x-member-id": memberId,
        },
        body: JSON.stringify({
          memberId,
          umbrellaVisibility: payload.umbrellaVisibility,
          umbrellaVisibleFields: payload.umbrellaVisibleFields,
        }),
      },
      fallback
    );
  },
};

// Unified export
export const memberApiClient = {
  profile: memberProfileApi,
  giving: memberGivingApi,
  roster: memberRosterApi,
  family: memberFamilyApi,
  transfer: memberTransferApi,
  umbrella: memberUmbrellaApi,
};

export default memberApiClient;
