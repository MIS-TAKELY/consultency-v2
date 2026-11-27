import { describe, expect, test } from "bun:test";
import { adminApiClient } from "../lib/api-client";
import { authClient } from "../lib/auth-client";
const adminNextConfig = require("../next.config.js");

describe("Admin App Frontend API Client & Rewrites", () => {
  test("next.config.js defines rewrites for /api/v1/:path* and /api/auth/:path*", async () => {
    expect(typeof adminNextConfig.rewrites).toBe("function");
    const rewrites = await adminNextConfig.rewrites();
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

  describe("adminApiClient.tenants", () => {
    test("getTenants returns active church tenants", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      expect(tenants.length).toBeGreaterThan(0);
      expect(tenants[0].name).toBeDefined();
      expect(tenants[0].slug).toBeDefined();
      expect(tenants[0].branchesCount).toBeGreaterThan(0);
    });

    test("createTenant onboards new church", async () => {
      const created = await adminApiClient.tenants.createTenant({
        name: "Lalitpur Grace Fellowship",
        denomination: "Alliance",
        contactEmail: "pastor@lalitpurgrace.org",
        contactPhone: "+977-9811223344",
        subscriptionPlan: "GROWTH",
      });
      expect(created.id).toBeDefined();
      expect(created.name).toBe("Lalitpur Grace Fellowship");
      expect(created.slug).toBe("lalitpur-grace-fellowship");
      expect(created.subscriptionPlan).toBe("GROWTH");
    }, 15000);

    test("updateTenantStatus updates tenant operational status", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const target = tenants[0];
      const updated = await adminApiClient.tenants.updateTenantStatus(target.id, "SUSPENDED");
      expect(updated).toBeDefined();
      expect(updated.status).toBe("SUSPENDED");

      const reverted = await adminApiClient.tenants.updateTenantStatus(target.id, "ACTIVE");
      expect(reverted.status).toBe("ACTIVE");
    });

    test("updateTenantPlan updates tenant subscription plan tier", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const target = tenants[0];
      const updated = await adminApiClient.tenants.updateTenantPlan(target.id, "ENTERPRISE");
      expect(updated).toBeDefined();
      expect(updated.subscriptionPlan).toBe("ENTERPRISE");

      const reverted = await adminApiClient.tenants.updateTenantPlan(target.id, "GROWTH");
      expect(reverted.subscriptionPlan).toBe("GROWTH");
    });

    test("deleteTenant soft-deactivates tenant", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const target = tenants[0];
      const result = await adminApiClient.tenants.deleteTenant(target.id);
      expect(result.success).toBe(true);
      expect(result.id).toBe(target.id);

      // Restore active status so platform metrics and active subscribers remain healthy
      await adminApiClient.tenants.updateTenantStatus(target.id, "ACTIVE");
    });
  });

  describe("adminApiClient.metrics", () => {
    test("getMetrics returns platform wide KPIs", async () => {
      const metrics = await adminApiClient.metrics.getMetrics();
      expect(metrics.activeTenants).toBeGreaterThan(0);
      expect(metrics.totalBranches).toBeGreaterThan(0);
      expect(metrics.totalCongregants).toBeGreaterThanOrEqual(0);
      expect(metrics.mrr).toBeGreaterThan(0);
    });
  });

  describe("adminApiClient.subscriptions", () => {
    test("getSubscriptions returns tiers, metrics, and subscriber counts", async () => {
      const subData = await adminApiClient.subscriptions.getSubscriptions();
      expect(subData.plans).toBeDefined();
      expect(subData.plans.length).toBe(3);
      expect(subData.totalMrr).toBeGreaterThan(0);
      expect(subData.activeSubscribersCount).toBeGreaterThan(0);
    });
  });

  describe("adminApiClient.settings", () => {
    test("getSettings returns current system configurations", async () => {
      const settings = await adminApiClient.settings.getSettings();
      expect(settings).toBeDefined();
      expect(typeof settings.maintenanceMode).toBe("boolean");
      expect(typeof settings.announcement).toBe("string");
    });

    test("updateSettings persists platform maintenance toggle and announcement", async () => {
      const updated = await adminApiClient.settings.updateSettings({
        maintenanceMode: true,
        announcement: "Scheduled maintenance tonight at 11 PM NPT",
      });
      expect(updated.maintenanceMode).toBe(true);
      expect(updated.announcement).toBe("Scheduled maintenance tonight at 11 PM NPT");

      // Revert
      const reverted = await adminApiClient.settings.updateSettings({
        maintenanceMode: false,
        announcement: "All systems operational across Nepal branches.",
      });
      expect(reverted.maintenanceMode).toBe(false);
    });
  });

  describe("adminApiClient.auditLogs", () => {
    test("getAuditLogs returns immutable security trail", async () => {
      const logs = await adminApiClient.auditLogs.getAuditLogs();
      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0].action).toBeDefined();
      expect(logs[0].actorName).toBeDefined();
      expect(logs[0].status).toBeDefined();
    });

    test("exportCsv generates structured compliance export string", () => {
      const mockLogs = [
        {
          id: "log-1",
          timestamp: "2026-11-22T10:00:00Z",
          actorName: "Super Admin",
          actorRole: "SUPER_ADMIN",
          tenantName: "Sachin Community Church",
          action: "UPDATE_STATUS",
          ipAddress: "127.0.0.1",
          details: "Changed status to ACTIVE",
          status: "SUCCESS" as const,
        },
      ];
      const csv = adminApiClient.auditLogs.exportCsv(mockLogs);
      expect(typeof csv).toBe("string");
      expect(csv).toContain("ID,Timestamp (UTC),Actor,Role,Tenant Scope,Action,IP Address,Status");
      expect(csv).toContain("log-1");
      expect(csv).toContain("Sachin Community Church");
      expect(csv).toContain("UPDATE_STATUS");
    });
  });

  describe("adminApiClient tenant administration", () => {
    test("getTenant returns profile, branches, staff, and session counts", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const detail = await adminApiClient.tenants.getTenant(tenants[0].id);

      expect(detail.id).toBe(tenants[0].id);
      expect(detail.name).toBe(tenants[0].name);
      expect(detail.branches.length).toBeGreaterThan(0);
      expect(detail.branches[0].isMainBranch).toBe(true);
      expect(detail.branches.some((b) => Boolean(b.parentBranchId))).toBe(true);
      expect(detail.users.length).toBeGreaterThan(0);
      expect(detail.users[0].email).toBeDefined();
      expect(typeof detail.users[0].pinConfigured).toBe("boolean");
      expect(detail.activeSessions).toBeGreaterThanOrEqual(0);
    });

    test("updateTenantProfile persists contact and identity changes", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const id = tenants[0].id;

      const updated = await adminApiClient.tenants.updateTenantProfile(id, {
        name: "Grace Community Fellowship Kathmandu",
        denomination: "Evangelical",
        contactEmail: "office@grace.org.np",
        contactPhone: "+977-9800000000",
        customDomain: "grace.churchkhata.org",
      });

      expect(updated.name).toBe("Grace Community Fellowship Kathmandu");
      expect(updated.denomination).toBe("Evangelical");
      expect(updated.contactEmail).toBe("office@grace.org.np");
      expect(updated.customDomain).toBe("grace.churchkhata.org");
    });

    test("resetUserPassword and resetUserPin return email delivery status", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const detail = await adminApiClient.tenants.getTenant(tenants[0].id);
      const user = detail.users[0];

      const passwordReset = await adminApiClient.tenants.resetUserPassword(
        detail.id,
        user.id
      );
      expect(passwordReset.success).toBe(true);
      expect(passwordReset.email).toBe(user.email);
      expect(passwordReset.emailSent).toBe(true);
      expect(passwordReset.sessionsRevoked).toBe(true);

      const pinReset = await adminApiClient.tenants.resetUserPin(detail.id, user.id);
      expect(pinReset.success).toBe(true);
      expect(pinReset.email).toBe(user.email);
      expect(pinReset.emailSent).toBe(true);
    });

    test("revokeUserSessions and revokeTenantSessions clear active sessions", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const detail = await adminApiClient.tenants.getTenant(tenants[0].id);
      const user = detail.users[0];

      const single = await adminApiClient.tenants.revokeUserSessions(detail.id, user.id);
      expect(single.success).toBe(true);
      expect(single.revoked).toBeGreaterThanOrEqual(0);

      const all = await adminApiClient.tenants.revokeTenantSessions(detail.id);
      expect(all.success).toBe(true);
      expect(all.revoked).toBeGreaterThanOrEqual(0);

      const refreshed = await adminApiClient.tenants.getTenant(detail.id);
      expect(refreshed.activeSessions).toBe(0);
    });

    test("createTenantUser adds a staff account with email delivery", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const id = tenants[0].id;
      const before = await adminApiClient.tenants.getTenant(id);

      const created = await adminApiClient.tenants.createTenantUser(id, {
        name: "Anisha Gurung",
        email: "treasurer@grace.org.np",
        role: "TREASURER",
      });

      expect(created.name).toBe("Anisha Gurung");
      expect(created.role).toBe("TREASURER");
      expect(created.emailSent).toBe(true);

      const after = await adminApiClient.tenants.getTenant(id);
      expect(after.users.length).toBe(before.users.length + 1);
      expect(after.users.some((u) => u.email === "treasurer@grace.org.np")).toBe(true);
    });

    test("createTenantBranch adds a physical branch", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const id = tenants[0].id;
      const before = await adminApiClient.tenants.getTenant(id);

      const branch = await adminApiClient.tenants.createTenantBranch(id, {
        name: "Pokhara Campus",
        city: "Pokhara",
        address: "Lakeside",
      });

      expect(branch.name).toBe("Pokhara Campus");
      expect(branch.city).toBe("Pokhara");
      expect(branch.isMainBranch).toBe(false);

      const after = await adminApiClient.tenants.getTenant(id);
      expect(after.branches.length).toBe(before.branches.length + 1);

      // Create a sub-branch under the newly created branch
      const subBranch = await adminApiClient.tenants.createTenantBranch(id, {
        name: "Lakeside Youth Fellowship",
        city: "Pokhara",
        parentBranchId: branch.id,
      });
      expect(subBranch.parentBranchId).toBe(branch.id);
      expect(subBranch.parentBranchName).toBe("Pokhara Campus");
    });

    test("updateTenantBranch supports attaching, re-parenting, promoting, renaming parent, and toggling active status", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const id = tenants[0].id;
      const before = await adminApiClient.tenants.getTenant(id);
      const mainBranch = before.branches[0];
      const secondTopLevel = before.branches.find(
        (b) => b.id !== mainBranch.id && !b.parentBranchId
      )!;
      expect(secondTopLevel).toBeDefined();

      const created = await adminApiClient.tenants.createTenantBranch(id, {
        name: "Bhaktapur Plant",
        city: "Bhaktapur",
      });

      // 1. Attach as छोरी मण्डली under main branch
      const attached = await adminApiClient.tenants.updateTenantBranch(id, created.id, {
        name: "Bhaktapur Outreach",
        city: "Bhaktapur",
        parentBranchId: mainBranch.id,
      });
      expect(attached.name).toBe("Bhaktapur Outreach");
      expect(attached.parentBranchId).toBe(mainBranch.id);
      expect(attached.parentBranchName).toBe(mainBranch.name);

      // 2. Re-parent to second top-level hub
      const reparented = await adminApiClient.tenants.updateTenantBranch(id, created.id, {
        parentBranchId: secondTopLevel.id,
      });
      expect(reparented.parentBranchId).toBe(secondTopLevel.id);
      expect(reparented.parentBranchName).toBe(secondTopLevel.name);

      // 3. Rename parent and confirm child's parentBranchName syncs
      const originalParentName = secondTopLevel.name;
      const renamedParent = await adminApiClient.tenants.updateTenantBranch(
        id,
        secondTopLevel.id,
        { name: "Pokhara Hub Renamed" }
      );
      expect(renamedParent.name).toBe("Pokhara Hub Renamed");
      const afterRename = await adminApiClient.tenants.getTenant(id);
      const syncedChild = afterRename.branches.find((b) => b.id === created.id);
      expect(syncedChild?.parentBranchName).toBe("Pokhara Hub Renamed");

      // Restore parent name
      await adminApiClient.tenants.updateTenantBranch(id, secondTopLevel.id, {
        name: originalParentName,
      });

      // 4. Promote back to top-level with explicit null
      const promoted = await adminApiClient.tenants.updateTenantBranch(id, created.id, {
        parentBranchId: null,
      });
      expect(promoted.parentBranchId).toBeNull();
      expect(promoted.parentBranchName).toBeNull();

      // 5. Toggle isActive false -> true
      const deactivated = await adminApiClient.tenants.updateTenantBranch(id, created.id, {
        isActive: false,
      });
      expect(deactivated.isActive).toBe(false);

      const reactivated = await adminApiClient.tenants.updateTenantBranch(id, created.id, {
        isActive: true,
      });
      expect(reactivated.isActive).toBe(true);

      // Invariant: main branch stays intact
      const finalDetail = await adminApiClient.tenants.getTenant(id);
      expect(finalDetail.branches[0].isMainBranch).toBe(true);
    });

    test("deleteTenant archives the church and revokes sessions", async () => {
      const tenants = await adminApiClient.tenants.getTenants();
      const id = tenants[0].id;

      const result = await adminApiClient.tenants.deleteTenant(id);
      expect(result.success).toBe(true);
      expect(result.id).toBe(id);

      const archived = await adminApiClient.tenants.getTenant(id);
      expect(archived.status).toBe("ARCHIVED");
      expect(archived.activeSessions).toBe(0);

      // Restore so other tests keep a healthy active tenant.
      await adminApiClient.tenants.updateTenantStatus(id, "ACTIVE");
      const restored = await adminApiClient.tenants.getTenant(id);
      expect(restored.status).toBe("ACTIVE");
    });
  });
});
