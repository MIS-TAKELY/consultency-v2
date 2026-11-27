/**
 * Domain-Specific Assertions for Multi-Tenant Umbrella Isolation & Visibility
 */

import { expect } from "bun:test";
import type { ApiResponse } from "./http-client";

export function assertStatus(res: ApiResponse, expectedStatus: number) {
  if (res.status !== expectedStatus) {
    throw new Error(
      `Expected HTTP status ${expectedStatus} but received ${res.status}. Body: ${res.rawText}`,
    );
  }
}

export function assertDirectoryExcludes(directory: any, entityIdOrName: string) {
  expect(directory).toBeDefined();
  const branches = directory?.branches || [];
  const members = directory?.members || [];
  const branchFound = branches.some((b: any) => b.id === entityIdOrName || b.name === entityIdOrName);
  const memberFound = members.some(
    (m: any) => m.id === entityIdOrName || m.fullName === entityIdOrName,
  );
  expect(branchFound).toBe(false);
  expect(memberFound).toBe(false);
}

export function assertDirectoryIncludes(directory: any, entityIdOrName: string) {
  expect(directory).toBeDefined();
  const branches = directory?.branches || [];
  const members = directory?.members || [];
  const found =
    branches.some((b: any) => b.id === entityIdOrName || b.name === entityIdOrName) ||
    members.some((m: any) => m.id === entityIdOrName || m.fullName === entityIdOrName);
  expect(found).toBe(true);
}

export function assertFieldsMasked(entity: Record<string, any>, fieldsToCheck: string[]) {
  expect(entity).toBeDefined();
  for (const field of fieldsToCheck) {
    const val = entity[field];
    expect(val === undefined || val === null).toBe(true);
  }
}

export function assertFieldsExposed(entity: Record<string, any>, fieldsToCheck: string[]) {
  expect(entity).toBeDefined();
  for (const field of fieldsToCheck) {
    const val = entity[field];
    expect(val !== undefined && val !== null && val !== "").toBe(true);
  }
}

export function assertFinanceIsolation(records: any[], expectedOrgId: string) {
  expect(Array.isArray(records)).toBe(true);
  for (const rec of records) {
    expect(rec.organizationId).toBe(expectedOrgId);
  }
}

export function assertDirectoryStructure(directory: any) {
  expect(directory).toBeDefined();
  expect(Array.isArray(directory.branches)).toBe(true);
  expect(Array.isArray(directory.members)).toBe(true);

  // Each branch has minimum invariant properties
  for (const branch of directory.branches) {
    expect(typeof branch.id).toBe("string");
    expect(typeof branch.name).toBe("string");
    // Extra internal columns must never be exposed
    expect(branch.password).toBeUndefined();
    expect(branch.internalNotes).toBeUndefined();
  }

  // Each member has minimum invariant properties
  for (const member of directory.members) {
    expect(typeof member.id).toBe("string");
    expect(typeof member.fullName).toBe("string");
    expect(typeof member.branchId).toBe("string");
    expect(typeof member.branchName).toBe("string");
    // Confidential columns must never be exposed
    expect(member.baptismStatus).toBeUndefined();
    expect(member.givingTotal).toBeUndefined();
    expect(member.pastoralNotes).toBeUndefined();
  }
}
