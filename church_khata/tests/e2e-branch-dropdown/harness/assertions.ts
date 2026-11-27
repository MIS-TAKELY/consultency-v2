import { expect } from "bun:test";
import type { ApiResponse } from "./http-client";
import type { BranchRecord } from "./types";

export function assertStatus(
  res: ApiResponse<unknown>,
  expected: number | number[],
  label?: string,
): void {
  const allowed = Array.isArray(expected) ? expected : [expected];
  if (!allowed.includes(res.status)) {
    throw new Error(
      `${label ? `[${label}] ` : ""}Expected HTTP ${allowed.join(" or ")}, got ${res.status}. Body: ${res.rawText}`,
    );
  }
}

export function assertValidBranchRecord(branch: BranchRecord): void {
  expect(typeof branch.id).toBe("string");
  expect(branch.id.length).toBeGreaterThan(0);
  expect(typeof branch.name).toBe("string");
  expect(typeof branch.code).toBe("string");
  expect(typeof branch.city).toBe("string");
  expect(typeof branch.isMainBranch).toBe("boolean");
  expect(typeof branch.isActive).toBe("boolean");
  expect("parentBranchId" in branch).toBe(true);
  expect("parentBranchName" in branch).toBe(true);
}

/**
 * Verifies deterministic branch listing order per PROJECT.md F2:
 * isMainBranch DESC, parentBranchId NULLS FIRST, name ASC.
 */
export function assertBranchHierarchyOrdering(branches: BranchRecord[]): void {
  for (let i = 1; i < branches.length; i++) {
    const prev = branches[i - 1]!;
    const curr = branches[i]!;

    const prevMain = prev.isMainBranch ? 1 : 0;
    const currMain = curr.isMainBranch ? 1 : 0;
    if (prevMain !== currMain) {
      expect(prevMain).toBeGreaterThan(currMain);
      continue;
    }

    const prevHasParent = prev.parentBranchId ? 1 : 0;
    const currHasParent = curr.parentBranchId ? 1 : 0;
    if (prevHasParent !== currHasParent) {
      expect(prevHasParent).toBeLessThan(currHasParent);
      continue;
    }

    if (prevHasParent === 1 && currHasParent === 1 && prev.parentBranchId !== curr.parentBranchId) {
      expect(prev.parentBranchId!.localeCompare(curr.parentBranchId!)).toBeLessThanOrEqual(0);
      continue;
    }

    expect(prev.name.localeCompare(curr.name)).toBeLessThanOrEqual(0);
  }
}

export function assertNoBranchCrossTenantLeak(
  branches: BranchRecord[],
  expectedOrgId: string,
  forbiddenOrgIds: string[] = [],
): void {
  for (const b of branches) {
    if (b.organizationId) {
      expect(b.organizationId).toBe(expectedOrgId);
      expect(forbiddenOrgIds).not.toContain(b.organizationId);
    }
  }
}
