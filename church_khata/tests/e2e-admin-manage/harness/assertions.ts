import { expect } from "bun:test";
import type { ApiResponse } from "./http-client";
import type {
  AuditLogRecord,
  CapturedEmail,
  TenantDetailRecord,
} from "./types";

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

const ALWAYS_FORBIDDEN_KEYS = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "pinhash",
  "pin_hash",
  "hashedpassword",
  "hashed_password",
  "resettoken",
  "reset_token",
]);

const NON_AUDIT_FORBIDDEN_KEYS = new Set([
  "token",
  "sessiontoken",
  "session_token",
  "accesstoken",
  "access_token",
  "refreshtoken",
  "refresh_token",
]);

export function assertNoSensitiveFields(payload: unknown): void {
  const visited = new WeakSet<object>();

  const walk = (node: unknown, inAuditDetails: boolean, path: string): void => {
    if (node === null || node === undefined || typeof node !== "object") {
      return;
    }
    if (visited.has(node)) {
      return;
    }
    visited.add(node);

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        walk(node[i], inAuditDetails, `${path}[${i}]`);
      }
      return;
    }

    const record = node as Record<string, unknown>;
    const looksLikeAuditRecord =
      typeof record.action === "string" &&
      ("actorName" in record || "actorRole" in record) &&
      "details" in record;

    for (const [key, value] of Object.entries(record)) {
      const lowerKey = key.toLowerCase();
      const nextPath = path ? `${path}.${key}` : key;
      if (ALWAYS_FORBIDDEN_KEYS.has(lowerKey)) {
        throw new Error(`Sensitive field "${nextPath}" leaked in API response`);
      }
      if (!inAuditDetails && NON_AUDIT_FORBIDDEN_KEYS.has(lowerKey)) {
        throw new Error(`Sensitive token field "${nextPath}" leaked in API response`);
      }
      const childInAuditDetails =
        inAuditDetails || (looksLikeAuditRecord && key === "details");
      walk(value, childInAuditDetails, nextPath);
    }
  };

  walk(payload, false, "");
}

export function assertValidTenantDetail(detail: TenantDetailRecord): void {
  expect(typeof detail.id).toBe("string");
  expect(typeof detail.name).toBe("string");
  expect(typeof detail.slug).toBe("string");
  expect(["STARTER", "GROWTH", "ENTERPRISE"]).toContain(detail.subscriptionPlan);
  expect(["ACTIVE", "SUSPENDED", "ARCHIVED", "PENDING_APPROVAL"]).toContain(detail.status);
  expect(typeof detail.isActive).toBe("boolean");
  expect(typeof detail.branchesCount).toBe("number");
  expect(typeof detail.totalMembers).toBe("number");
  expect(typeof detail.activeSessionsCount).toBe("number");
  expect(detail.planLimits).toBeDefined();
  expect(typeof detail.planLimits.maxMembers).toBe("number");
  expect(typeof detail.planLimits.maxBranches).toBe("number");
  expect(typeof detail.planLimits.monthlyPriceNpr).toBe("number");
  expect(Array.isArray(detail.branches)).toBe(true);
  expect(Array.isArray(detail.users)).toBe(true);
  expect(Array.isArray(detail.recentAuditLogs)).toBe(true);
  assertNoSensitiveFields(detail);
}

export function assertEmailDispatched(
  email: CapturedEmail | undefined,
  expectedTo: string,
  expectedSubstrings: string[],
): CapturedEmail {
  expect(email).toBeDefined();
  const captured = email!;
  expect(captured.to.toLowerCase()).toBe(expectedTo.toLowerCase());
  const combined = `${captured.subject}\n${captured.text}\n${captured.html}`;
  for (const snippet of expectedSubstrings) {
    expect(combined).toContain(snippet);
  }
  return captured;
}

export function assertAuditLogsScopedToTenant(
  logs: AuditLogRecord[],
  tenantId: string,
  forbiddenTenantIds: string[] = [],
): void {
  for (const log of logs) {
    if (log.tenantId) {
      expect(log.tenantId).toBe(tenantId);
      expect(forbiddenTenantIds).not.toContain(log.tenantId);
    }
    const serialized = JSON.stringify(log);
    expect(serialized).not.toMatch(/Sachin@2026!|TestPass@2026!/);
  }
}
