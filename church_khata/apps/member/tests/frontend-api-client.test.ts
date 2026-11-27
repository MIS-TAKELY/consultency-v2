import { describe, expect, test } from "bun:test";
import { memberApiClient } from "../lib/api-client";
import { authClient } from "../lib/auth-client";
import {
  extractTenantSlug,
  formatTenantName,
  formatTenantShortName,
  getTenantInitials,
} from "../lib/tenant-context";
import {
  isProtectedRoute,
  isPublicOrStaticRoute,
} from "../middleware";
const memberNextConfig = require("../next.config.js");

describe("Member App Frontend API Client & Rewrites", () => {
  test("next.config.js defines rewrites for /api/v1/:path* and /api/auth/:path*", async () => {
    expect(typeof memberNextConfig.rewrites).toBe("function");
    const rewrites = await memberNextConfig.rewrites();
    expect(rewrites.length).toBeGreaterThanOrEqual(2);

    const apiRewrite = rewrites.find((r: any) => r.source === "/api/v1/:path*");
    expect(apiRewrite).toBeDefined();
    expect(apiRewrite.destination).toContain("/api/v1/:path*");

    const authRewrite = rewrites.find((r: any) => r.source === "/api/auth/:path*");
    expect(authRewrite).toBeDefined();
    expect(authRewrite.destination).toContain("/api/auth/:path*");
  });

  test("auth-client initializes Better Auth client", () => {
    expect(authClient).toBeDefined();
    expect(typeof authClient.signIn).toBeDefined();
  });

  describe("Subdomain Tenant Context", () => {
    test("extractTenantSlug extracts valid church subdomains", () => {
      expect(extractTenantSlug("sachin.localhost:3003")).toBe("sachin");
      expect(extractTenantSlug("sachin.localhost")).toBe("sachin");
      expect(extractTenantSlug("localhost:3003")).toBeNull();
      expect(extractTenantSlug("127.0.0.1:3003")).toBeNull();
    });

    test("formatTenantName and formatTenantShortName format branded titles", () => {
      expect(formatTenantName("sachin")).toBe("Sachin Community Church");
      expect(formatTenantShortName("sachin")).toBe("Sachin Community");
      expect(formatTenantName(null)).toBe("Grace Community Fellowship");
      expect(formatTenantShortName(null)).toBe("Grace Community");
    });

    test("getTenantInitials returns distinctive avatar badges", () => {
      expect(getTenantInitials("sachin")).toBe("SC");
      expect(getTenantInitials(null)).toBe("CK");
    });
  });

  describe("Route Protection Middleware Rules", () => {
    test("isProtectedRoute identifies member private routes", () => {
      expect(isProtectedRoute("/")).toBe(true);
      expect(isProtectedRoute("/giving")).toBe(true);
      expect(isProtectedRoute("/roster")).toBe(true);
      expect(isProtectedRoute("/attendance")).toBe(true);
      expect(isProtectedRoute("/family")).toBe(true);
      expect(isProtectedRoute("/profile")).toBe(true);
      expect(isProtectedRoute("/directory")).toBe(true);
    });

    test("isPublicOrStaticRoute allows public assets and login", () => {
      expect(isPublicOrStaticRoute("/login")).toBe(true);
      expect(isPublicOrStaticRoute("/_next/static/chunk.js")).toBe(true);
      expect(isPublicOrStaticRoute("/favicon.ico")).toBe(true);
      expect(isPublicOrStaticRoute("/giving")).toBe(false);
    });
  });

  describe("memberApiClient.profile", () => {
    test("getMe returns active member profile and streak", async () => {
      const me = await memberApiClient.profile.getMe("mem-101");
      expect(me.memberCode).toBeDefined();
      expect(me.fullName).toBeDefined();
      expect(me.branchName).toBeDefined();
      expect(me.consecutiveSundaysAttended).toBeGreaterThanOrEqual(1);
    });

    test("updateProfile updates contact number and data sharing consent", async () => {
      const updated = await memberApiClient.profile.updateProfile({
        phone: "+977-9800001122",
        dataSharingConsent: true,
      });
      expect(updated.phone).toBe("+977-9800001122");
      expect(updated.dataSharingConsent).toBe(true);
    });
  });

  describe("memberApiClient.family", () => {
    test("getFamily returns kinship tree and flags relocated members", async () => {
      const family = await memberApiClient.family.getFamily("mem-101");
      expect(family.householdName).toBeDefined();
      expect(family.members.length).toBeGreaterThan(0);
      const relocated = family.members.find((m: any) => m.isRelocated);
      if (relocated) {
        expect(relocated.relocatedBranchName).toBeDefined();
      }
    });
  });

  describe("memberApiClient.giving", () => {
    test("getGivingSummary returns congregant YTD amount and receipt history", async () => {
      const summary = await memberApiClient.giving.getGivingSummary("mem-101");
      expect(summary.ytdGiving).toBeGreaterThan(0);
      expect(summary.receipts.length).toBeGreaterThan(0);
      expect(summary.receipts[0].receiptNumber).toBeDefined();
    });

    test("initiateDigitalOffering generates valid QR payload with target fund and amount", async () => {
      const qr = await memberApiClient.giving.initiateDigitalOffering(
        2500,
        "Building Project Fund",
        "FONEPAY_QR"
      );
      expect(qr.qrPayload).toBeDefined();
      expect(qr.qrPayload).toContain("churchkhata://pay");
      expect(qr.amount).toBe(2500);
      expect(qr.expirySeconds).toBeGreaterThan(0);
    });
  });

  describe("memberApiClient.roster", () => {
    test("getMyDuties retrieves upcoming service assignments", async () => {
      const duties = await memberApiClient.roster.getMyDuties("mem-101");
      expect(duties.length).toBeGreaterThan(0);
      expect(duties[0].role).toBeDefined();
      expect(duties[0].serviceName).toBeDefined();
    });

    test("requestDutySwap submits swap request to leadership", async () => {
      const res = await memberApiClient.roster.requestDutySwap(
        "duty-501",
        "Brother Daniel Tamang",
        "Family commitment"
      );
      expect(res.status).toBe("PENDING_LEADERSHIP_APPROVAL");
      expect(res.swapWithMemberName).toBe("Brother Daniel Tamang");
    });
  });

  describe("memberApiClient.transfer", () => {
    test("applyTransfer submits relocation application", async () => {
      const res = await memberApiClient.transfer.applyTransfer({
        destBranch: "Pokhara Lakeside Branch",
        reason: "Job relocation",
      });
      expect(res.status).toBe("REQUESTED");
      expect(res.destBranch).toBe("Pokhara Lakeside Branch");
    });
  });

  describe("memberApiClient.umbrella", () => {
    test("getDirectory returns umbrella directory with branches and members", async () => {
      const dir = await memberApiClient.umbrella.getDirectory();
      expect(dir).toBeDefined();
      expect(Array.isArray(dir.branches)).toBe(true);
      expect(Array.isArray(dir.members)).toBe(true);
    });

    test("getMemberVisibility returns default hidden settings for congregant", async () => {
      const settings = await memberApiClient.umbrella.getMemberVisibility("mem-101");
      expect(settings).toBeDefined();
      expect(settings.umbrellaVisibility).toBe(false);
      expect(settings.umbrellaVisibleFields.phone).toBe(false);
      expect(settings.umbrellaVisibleFields.email).toBe(false);
    });

    test("updateMemberVisibility updates umbrella opt-in and granular fields", async () => {
      const updated = await memberApiClient.umbrella.updateMemberVisibility({
        memberId: "mem-101",
        umbrellaVisibility: true,
        umbrellaVisibleFields: {
          phone: true,
          email: false,
          address: true,
          churchRole: true,
        },
      });
      expect(updated.umbrellaVisibility).toBe(true);
      expect(updated.umbrellaVisibleFields.phone).toBe(true);
      expect(updated.umbrellaVisibleFields.email).toBe(false);
      expect(updated.umbrellaVisibleFields.address).toBe(true);
    });
  });
});
