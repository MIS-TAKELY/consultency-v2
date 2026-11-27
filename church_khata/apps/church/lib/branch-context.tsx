"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useCallback,
} from "react";
import {
  apiClient,
  ChurchBranchItem,
  isMockEnabled,
  isMockOrTest,
  setApiActiveBranchId,
} from "./api-client";
import { getTenantBranches } from "./tenant-context";

export type ChurchRole = "CHURCH_HEAD" | "BRANCH_HEAD" | "TREASURER";

/**
 * There is no user-facing branch switcher. The scope is fixed by role:
 * leadership works church-wide ("ALL"), while branch pastors and treasurers are
 * pinned to the branch they are assigned to. This context still exposes the
 * resulting scope so pages and API calls stay consistently scoped.
 */
export interface BranchContextValue {
  branches: ChurchBranchItem[];
  isLoadingBranches: boolean;
  branchesError: string | null;
  refreshBranches: () => Promise<void>;
  currentRole: ChurchRole;
  userRole: ChurchRole;
  activeBranchId: string;
  assignedBranchId: string;
  isLocked: boolean;
  isLockedToBranch: boolean;
  canManageBranches: boolean;
  /** True only when rendered inside a real <BranchProvider> (false for the bare default context). */
  isProvided: boolean;
  setRole: (role: ChurchRole) => void;
}

const defaultBranchId = "br-ktm-central";

function seedTenantBranches(tenantSlug?: string): ChurchBranchItem[] {
  return getTenantBranches(tenantSlug).map((b) => ({
    id: b.id,
    name: b.name,
    code: (b as any).code || "MAIN-01",
    city: b.city,
    address: "",
    phone: "",
    email: "",
    isMainBranch: Boolean(b.isMain),
    isActive: true,
    parentBranchId: null,
    parentBranchName: null,
    childrenCount: 0,
  }));
}

const BranchContext = createContext<BranchContextValue>({
  branches: [],
  isLoadingBranches: false,
  branchesError: null,
  refreshBranches: async () => {},
  currentRole: "BRANCH_HEAD",
  userRole: "BRANCH_HEAD",
  activeBranchId: defaultBranchId,
  assignedBranchId: defaultBranchId,
  isLocked: true,
  isLockedToBranch: true,
  canManageBranches: false,
  isProvided: false,
  setRole: () => {},
});

export interface BranchProviderProps {
  children: React.ReactNode;
  initialRole?: ChurchRole;
  initialBranchId?: string;
  assignedBranchId?: string;
  initialBranches?: ChurchBranchItem[];
  tenantSlug?: string;
}

function useIsomorphicLayoutEffect(
  effect: React.EffectCallback,
  deps?: React.DependencyList
) {
  const useEffectHook =
    typeof window !== "undefined" && typeof document !== "undefined"
      ? useLayoutEffect
      : useEffect;
  return useEffectHook(effect, deps);
}

export const BranchProvider: React.FC<BranchProviderProps> = ({
  children,
  initialRole = "BRANCH_HEAD",
  initialBranchId,
  assignedBranchId = defaultBranchId,
  initialBranches,
  tenantSlug,
}) => {
  const [currentRole, setRoleState] = useState<ChurchRole>(initialRole);

  const [branches, setBranches] = useState<ChurchBranchItem[]>(() => {
    if (initialBranches !== undefined) return initialBranches;
    if (isMockOrTest()) return seedTenantBranches(tenantSlug);
    return [];
  });
  const [isLoadingBranches, setIsLoadingBranches] = useState<boolean>(false);
  const [branchesError, setBranchesError] = useState<string | null>(null);

  // Resolve legacy/mock branch identifiers (e.g. "br-ktm-central") to the
  // real branch UUIDs returned by the backend in live mode so that scoped
  // queries and writes target an existing branch.
  const [resolvedAssignedBranchId, setResolvedAssignedBranchId] = useState<string>(assignedBranchId);
  useEffect(() => {
    setResolvedAssignedBranchId(assignedBranchId);
  }, [assignedBranchId]);
  useEffect(() => {
    if (isMockOrTest()) return;
    if (!branches || branches.length === 0) return;
    if (resolvedAssignedBranchId === "ALL") return;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedAssignedBranchId)) {
      return;
    }
    const match =
      branches.find((b) => b.name === resolvedAssignedBranchId) ||
      branches.find((b) => b.code === resolvedAssignedBranchId) ||
      branches[0];
    if (match && match.id && match.id !== resolvedAssignedBranchId) {
      setResolvedAssignedBranchId(match.id);
    }
  }, [branches, resolvedAssignedBranchId]);

  useEffect(() => {
    setRoleState(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (initialBranches !== undefined) {
      setBranches(initialBranches);
      setBranchesError(null);
    }
  }, [initialBranches]);

  const isLocked = currentRole === "BRANCH_HEAD" || currentRole === "TREASURER";
  const isLockedToBranch = isLocked;
  const canManageBranches = !isLocked && currentRole === "CHURCH_HEAD";

  // Branch staff are pinned to their branch. Leadership defaults to the whole
  // church; an explicit initialBranchId (dedicated portal / embedded view) can
  // scope it, but there is no user-facing branch switch.
  const effectiveBranchId = isLocked
    ? resolvedAssignedBranchId
    : initialBranchId || "ALL";

  const refreshBranches = useCallback(async () => {
    if (isMockEnabled()) {
      setBranches((prev) => (prev.length > 0 ? prev : seedTenantBranches(tenantSlug)));
      return;
    }
    setIsLoadingBranches(true);
    setBranchesError(null);
    try {
      const data = await apiClient.branches.getBranches();
      setBranches(data);
    } catch (err: any) {
      setBranchesError(err?.message || "Failed to load branches.");
    } finally {
      setIsLoadingBranches(false);
    }
  }, [tenantSlug]);

  // Hydrate live branches in non-mock/non-test browser mode when initialBranches is omitted
  useEffect(() => {
    if (initialBranches === undefined && !isMockOrTest()) {
      void refreshBranches();
    }
  }, [initialBranches, refreshBranches]);

  // Keep api-client x-branch-id header synchronized with the role-derived scope
  useIsomorphicLayoutEffect(() => {
    setApiActiveBranchId(effectiveBranchId);
  }, [effectiveBranchId]);

  const setRole = useCallback(
    (newRole: ChurchRole) => {
      setRoleState(newRole);
      if (newRole === "BRANCH_HEAD" || newRole === "TREASURER") {
        setApiActiveBranchId(assignedBranchId);
      }
    },
    [assignedBranchId]
  );

  const value = useMemo(
    () => ({
      branches,
      isLoadingBranches,
      branchesError,
      refreshBranches,
      currentRole,
      userRole: currentRole,
      activeBranchId: effectiveBranchId,
      assignedBranchId: resolvedAssignedBranchId,
      isLocked,
      isLockedToBranch,
      canManageBranches,
      isProvided: true,
      setRole,
    }),
    [
      branches,
      isLoadingBranches,
      branchesError,
      refreshBranches,
      currentRole,
      effectiveBranchId,
      resolvedAssignedBranchId,
      isLocked,
      isLockedToBranch,
      canManageBranches,
      setRole,
    ]
  );

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
};

export function useBranchContext(): BranchContextValue {
  return useContext(BranchContext);
}

export const useBranch = useBranchContext;
