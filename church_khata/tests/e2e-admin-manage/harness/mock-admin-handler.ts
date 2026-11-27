import {
  PLAN_LIMITS_MAP,
  type ActorFixture,
  type AdminManageFixtures,
  type TenantFixture,
} from "./fixtures";
import { MailCapture } from "./mail-capture";
import type {
  AuditLogRecord,
  BanUserPayload,
  CreateTenantBranchPayload,
  CreateTenantUserPayload,
  PasswordResetMode,
  PlanTier,
  SendPasswordResetPayload,
  TenantBranchSummary,
  TenantDetailRecord,
  TenantListRecord,
  TenantStatus,
  TenantUserRole,
  TenantUserSummary,
  UpdatePlanPayload,
  UpdateStatusPayload,
  UpdateTenantPayload,
} from "./types";

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  pinHash: string;
  role: string;
  organizationRole: string;
  organizationId: string | null;
  branchId: string | null;
  emailVerified: boolean;
  needsPasswordChange: boolean;
  banned: boolean;
  banReason: string | null;
  banExpires: Date | null;
  createdAt: string;
}

interface StoredTenant {
  id: string;
  name: string;
  slug: string;
  denomination: string;
  customDomain: string | null;
  isNetworkHead: boolean;
  parentOrganizationId: string | null;
  subscriptionPlan: PlanTier;
  status: TenantStatus;
  isActive: boolean;
  contactEmail: string;
  contactPhone: string;
  city: string | null;
  country: string | null;
  notes: string | null;
  suspensionReason: string | null;
  archivedAt: string | null;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  memberLimitOverride: number | null;
  branchLimitOverride: number | null;
  totalMembers: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredBranch extends TenantBranchSummary {
  organizationId: string;
}

interface StoredSession {
  id: string;
  token: string;
  userId: string;
  activeOrganizationId: string | null;
  expiresAt: Date;
  createdAt: Date;
}

interface StoredVerification {
  id: string;
  identifier: string;
  value: string;
  expiresAt: Date;
}

const VALID_PLANS: PlanTier[] = ["STARTER", "GROWTH", "ENTERPRISE"];
const VALID_ROLES: TenantUserRole[] = [
  "PASTOR",
  "TREASURER",
  "BRANCH_HEAD",
  "CHURCH_HEAD",
  "MEMBER",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hashSecret(raw: string): string {
  const hasher = new Bun.CryptoHasher("sha256");
  hasher.update(`ck-salt:${raw}`);
  return `sha256:${hasher.digest("hex")}`;
}

function buildPortalUrl(slug: string, customDomain?: string | null): string {
  const trimmedDomain = (customDomain || "").trim().replace(/\/+$/, "");
  if (
    trimmedDomain &&
    !/\s/.test(trimmedDomain) &&
    !trimmedDomain.includes("://") &&
    !trimmedDomain.includes("/")
  ) {
    return `https://${trimmedDomain}/login`;
  }
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || process.env.ROOT_DOMAIN;
  if (rootDomain && rootDomain !== "localhost") {
    return `https://${slug}.${rootDomain}/login`;
  }
  return `http://${slug}.localhost:3002/login`;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });
}

class MalformedJsonError extends Error {}

function isSuperAdminRole(role: string): boolean {
  const lower = (role || "").toLowerCase();
  return lower === "super_admin" || lower === "superadmin";
}

export class MockAdminHandler {
  private tenants = new Map<string, StoredTenant>();
  private branches = new Map<string, StoredBranch>();
  private users = new Map<string, StoredUser>();
  private sessions = new Map<string, StoredSession>();
  private verifications = new Map<string, StoredVerification>();
  private auditLogs: AuditLogRecord[] = [];
  private mailCapture: MailCapture;

  constructor(fixtures: AdminManageFixtures, mailCapture = new MailCapture()) {
    this.mailCapture = mailCapture;
    this.seed(fixtures);
  }

  getMailCapture(): MailCapture {
    return this.mailCapture;
  }

  seed(fixtures: AdminManageFixtures): void {
    this.tenants.clear();
    this.branches.clear();
    this.users.clear();
    this.sessions.clear();
    this.verifications.clear();
    this.auditLogs = [];

    const seedTenant = (t: TenantFixture) => {
      const now = new Date().toISOString();
      this.tenants.set(t.id, {
        id: t.id,
        name: t.name,
        slug: t.slug,
        denomination: t.denomination,
        customDomain: t.customDomain,
        isNetworkHead: t.isNetworkHead,
        parentOrganizationId: t.parentOrganizationId,
        subscriptionPlan: t.subscriptionPlan,
        status: t.status,
        isActive: t.isActive,
        contactEmail: t.contactEmail,
        contactPhone: t.contactPhone,
        city: t.city,
        country: t.country,
        notes: t.notes,
        suspensionReason: null,
        archivedAt: null,
        trialEndsAt: null,
        subscriptionEndsAt: null,
        memberLimitOverride: null,
        branchLimitOverride: null,
        totalMembers: 0,
        createdAt: now,
        updatedAt: now,
      });
      for (const b of t.branches) {
        this.branches.set(b.id, { ...b });
      }
    };

    seedTenant(fixtures.tenantA);
    seedTenant(fixtures.tenantB);
    seedTenant(fixtures.tenantHead);

    const seedUser = (u: ActorFixture) => {
      this.users.set(u.id, {
        id: u.id,
        name: u.name,
        email: u.email,
        passwordHash: hashSecret(u.password),
        pinHash: hashSecret(u.pin),
        role: u.role,
        organizationRole: u.organizationRole,
        organizationId: u.organizationId,
        branchId: null,
        emailVerified: true,
        needsPasswordChange: false,
        banned: Boolean(u.banned),
        banReason: null,
        banExpires: null,
        createdAt: new Date().toISOString(),
      });
    };

    seedUser(fixtures.superAdmin);
    seedUser(fixtures.superAdminLower);
    seedUser(fixtures.pastorA);
    seedUser(fixtures.treasurerA);
    seedUser(fixtures.memberA);
    seedUser(fixtures.pastorB);
    seedUser(fixtures.churchHeadB);
    seedUser(fixtures.memberB);
    seedUser(fixtures.pastorHead);

    this.auditLogs.push(
      {
        id: crypto.randomUUID(),
        timestamp: new Date(Date.now() - 60_000).toISOString(),
        actorName: "System Seeder",
        actorRole: "SUPER_ADMIN",
        tenantId: fixtures.tenantA.id,
        tenantName: fixtures.tenantA.name,
        action: "TENANT_ONBOARDED",
        details: { slug: fixtures.tenantA.slug },
        ipAddress: "127.0.0.1",
        status: "SUCCESS",
      },
      {
        id: crypto.randomUUID(),
        timestamp: new Date(Date.now() - 50_000).toISOString(),
        actorName: "System Seeder",
        actorRole: "SUPER_ADMIN",
        tenantId: fixtures.tenantB.id,
        tenantName: fixtures.tenantB.name,
        action: "TENANT_ONBOARDED",
        details: { slug: fixtures.tenantB.slug },
        ipAddress: "127.0.0.1",
        status: "SUCCESS",
      },
    );
  }

  // Test inspection helpers (never exposed over HTTP)
  hasVerificationToken(token: string): boolean {
    const rec = this.verifications.get(`reset-password:${token}`);
    return Boolean(rec && rec.expiresAt.getTime() > Date.now());
  }

  expireVerificationToken(token: string): void {
    const rec = this.verifications.get(`reset-password:${token}`);
    if (rec) {
      rec.expiresAt = new Date(Date.now() - 10_000);
    }
  }

  seedVerificationToken(token: string, userId: string, expiresInMs = 3_600_000): void {
    this.verifications.set(`reset-password:${token}`, {
      id: crypto.randomUUID(),
      identifier: `reset-password:${token}`,
      value: userId,
      expiresAt: new Date(Date.now() + expiresInMs),
    });
  }

  getStoredPinHash(userId: string): string | null {
    return this.users.get(userId)?.pinHash ?? null;
  }

  getStoredPasswordHash(userId: string): string | null {
    return this.users.get(userId)?.passwordHash ?? null;
  }

  private extractSessionTokenFromCookie(req: Request): string | null {
    const cookieHeader = req.headers.get("cookie") || "";
    const parts = cookieHeader.split(";").map((c) => c.trim());
    for (const part of parts) {
      if (part.startsWith("better-auth.session_token=")) {
        const val = part.slice("better-auth.session_token=".length).trim();
        return val || null;
      }
    }
    return null;
  }

  private extractRequestedTenantSlug(req: Request): string | null {
    const explicit =
      req.headers.get("x-tenant-slug") || req.headers.get("x-tenant-id") || "";
    if (explicit && explicit !== "default" && explicit !== "default-tenant") {
      return explicit.trim().toLowerCase();
    }
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const hostNoPort = host.split(":")[0] || "";
    if (hostNoPort.endsWith(".localhost") && hostNoPort !== "localhost") {
      return hostNoPort.replace(/\.localhost$/, "").toLowerCase();
    }
    return null;
  }

  private findTenantByIdOrSlug(idOrSlug: string): StoredTenant | undefined {
    const byId = this.tenants.get(idOrSlug);
    if (byId) return byId;
    const norm = idOrSlug.toLowerCase();
    for (const t of this.tenants.values()) {
      if (t.slug.toLowerCase() === norm) return t;
    }
    return undefined;
  }

  private resolveSession(req: Request): { session: StoredSession; user: StoredUser } | null {
    const token = this.extractSessionTokenFromCookie(req);
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      if (session) this.sessions.delete(token);
      return null;
    }
    const user = this.users.get(session.userId);
    if (!user) return null;
    if (user.banned && (!user.banExpires || user.banExpires.getTime() > Date.now())) {
      return null;
    }
    if (!isSuperAdminRole(user.role) && user.organizationId) {
      const org = this.tenants.get(user.organizationId);
      if (!org || !org.isActive) {
        return null;
      }
    }
    return { session, user };
  }

  private requireSuperAdmin(
    req: Request,
  ): { user: StoredUser; session: StoredSession } | Response {
    const resolved = this.resolveSession(req);
    if (!resolved) {
      return jsonResponse({ message: "Unauthorized: Super Admin session required" }, 401);
    }
    if (!isSuperAdminRole(resolved.user.role)) {
      return jsonResponse({ message: "Forbidden: SUPER_ADMIN role required" }, 403);
    }
    return resolved;
  }

  private recordAudit(
    actor: StoredUser,
    tenant: StoredTenant | null,
    action: string,
    details: Record<string, unknown>,
    status: "SUCCESS" | "FAILED" | "WARNING" = "SUCCESS",
  ): void {
    this.auditLogs.push({
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      actorName: actor.name,
      actorRole: actor.role,
      tenantId: tenant?.id ?? null,
      tenantName: tenant?.name ?? "Platform",
      action,
      details,
      ipAddress: "127.0.0.1",
      status,
    });
  }

  private buildTenantDetail(tenant: StoredTenant): TenantDetailRecord {
    const tenantBranches = Array.from(this.branches.values())
      .filter((b) => b.organizationId === tenant.id)
      .map(({ organizationId: _orgId, ...rest }) => rest);

    const tenantUsers: TenantUserSummary[] = Array.from(this.users.values())
      .filter((u) => u.organizationId === tenant.id)
      .map((u) => {
        const activeSessionsCount = Array.from(this.sessions.values()).filter(
          (s) => s.userId === u.id && s.expiresAt.getTime() > Date.now(),
        ).length;
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          organizationRole: u.organizationRole,
          emailVerified: u.emailVerified,
          needsPasswordChange: u.needsPasswordChange,
          banned: u.banned,
          banReason: u.banReason,
          banExpires: u.banExpires ? u.banExpires.toISOString() : null,
          activeSessionsCount,
          pinConfigured: Boolean(u.pinHash),
          createdAt: u.createdAt,
        };
      });

    const activeSessionsCount = tenantUsers.reduce(
      (sum, u) => sum + u.activeSessionsCount,
      0,
    );

    const recentAuditLogs = this.auditLogs
      .filter((l) => l.tenantId === tenant.id)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      denomination: tenant.denomination,
      customDomain: tenant.customDomain,
      isNetworkHead: tenant.isNetworkHead,
      parentOrganizationId: tenant.parentOrganizationId,
      subscriptionPlan: tenant.subscriptionPlan,
      status: tenant.status,
      isActive: tenant.isActive,
      branchesCount: tenantBranches.length,
      totalMembers: tenant.totalMembers,
      activeSessionsCount,
      createdAt: tenant.createdAt,
      updatedAt: tenant.updatedAt,
      contactEmail: tenant.contactEmail,
      contactPhone: tenant.contactPhone,
      city: tenant.city,
      country: tenant.country,
      notes: tenant.notes,
      suspensionReason: tenant.suspensionReason,
      archivedAt: tenant.archivedAt,
      trialEndsAt: tenant.trialEndsAt,
      subscriptionEndsAt: tenant.subscriptionEndsAt,
      memberLimitOverride: tenant.memberLimitOverride,
      branchLimitOverride: tenant.branchLimitOverride,
      planLimits: { ...PLAN_LIMITS_MAP[tenant.subscriptionPlan] },
      branches: tenantBranches,
      users: tenantUsers,
      recentAuditLogs,
    };
  }

  private buildTenantListItem(tenant: StoredTenant): TenantListRecord {
    const branchesCount = Array.from(this.branches.values()).filter(
      (b) => b.organizationId === tenant.id,
    ).length;
    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      denomination: tenant.denomination,
      branchesCount,
      totalMembers: tenant.totalMembers,
      subscriptionPlan: tenant.subscriptionPlan,
      status: tenant.status,
      isActive: tenant.isActive,
      customDomain: tenant.customDomain,
      createdAt: tenant.createdAt,
      contactEmail: tenant.contactEmail,
      contactPhone: tenant.contactPhone,
    };
  }

  private revokeUserSessionsInternal(userId: string): number {
    let count = 0;
    for (const [token, s] of this.sessions.entries()) {
      if (s.userId === userId) {
        this.sessions.delete(token);
        count++;
      }
    }
    return count;
  }

  private revokeTenantSessionsInternal(tenantId: string): number {
    const tenantUserIds = new Set(
      Array.from(this.users.values())
        .filter((u) => u.organizationId === tenantId)
        .map((u) => u.id),
    );
    let count = 0;
    for (const [token, s] of this.sessions.entries()) {
      if (tenantUserIds.has(s.userId) || s.activeOrganizationId === tenantId) {
        this.sessions.delete(token);
        count++;
      }
    }
    return count;
  }

  private async readJson(req: Request): Promise<Record<string, any>> {
    const text = await req.text();
    if (!text.trim()) return {};
    try {
      const parsed = JSON.parse(text);
      if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new MalformedJsonError("Request body must be a JSON object");
      }
      return parsed;
    } catch (err) {
      if (err instanceof MalformedJsonError) throw err;
      if (err instanceof SyntaxError) {
        throw new MalformedJsonError("Malformed JSON request body");
      }
      throw err;
    }
  }

  async handle(req: Request): Promise<Response> {
    try {
      return await this.handleInner(req);
    } catch (err) {
      if (err instanceof MalformedJsonError) {
        return jsonResponse({ message: err.message }, 400);
      }
      throw err;
    }
  }

  private async handleInner(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method.toUpperCase();

    // =========================================================================
    // Better Auth Endpoints
    // =========================================================================
    if (path === "/api/auth/sign-in/email" && method === "POST") {
      const body = await this.readJson(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");

      const user = Array.from(this.users.values()).find(
        (u) => u.email.toLowerCase() === email,
      );
      if (!user || user.passwordHash !== hashSecret(password)) {
        return jsonResponse({ message: "Invalid email or password" }, 401);
      }

      if (user.banned && (!user.banExpires || user.banExpires.getTime() > Date.now())) {
        return jsonResponse(
          { message: user.banReason || "Your account has been banned." },
          403,
        );
      }

      const requestedSlug = this.extractRequestedTenantSlug(req);
      if (!isSuperAdminRole(user.role)) {
        if (!user.organizationId) {
          return jsonResponse({ message: "User is not assigned to a church." }, 401);
        }
        const userOrg = this.tenants.get(user.organizationId);
        if (!userOrg || !userOrg.isActive) {
          return jsonResponse(
            { message: "Church organization is suspended or inactive." },
            403,
          );
        }
        if (requestedSlug) {
          const targetOrg = this.findTenantByIdOrSlug(requestedSlug);
          if (!targetOrg) {
            return jsonResponse({ message: "Church organization not found." }, 401);
          }
          if (!targetOrg.isActive) {
            return jsonResponse({ message: "Church organization is suspended." }, 403);
          }
          if (targetOrg.id !== user.organizationId) {
            return jsonResponse(
              { message: "User does not belong to the church organization." },
              401,
            );
          }
        }
      }

      const token = `sess-${crypto.randomUUID()}`;
      const expiresAt = new Date(Date.now() + 86_400_000);
      this.sessions.set(token, {
        id: crypto.randomUUID(),
        token,
        userId: user.id,
        activeOrganizationId: user.organizationId,
        expiresAt,
        createdAt: new Date(),
      });

      return jsonResponse(
        {
          token,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            organizationId: user.organizationId,
            needsPasswordChange: user.needsPasswordChange,
          },
        },
        200,
        {
          "Set-Cookie": `better-auth.session_token=${token}; Path=/; HttpOnly; SameSite=Lax`,
        },
      );
    }

    if (path === "/api/auth/get-session" && method === "GET") {
      const resolved = this.resolveSession(req);
      if (!resolved) {
        return jsonResponse(null, 200);
      }
      const requestedSlug = this.extractRequestedTenantSlug(req);
      if (requestedSlug && !isSuperAdminRole(resolved.user.role)) {
        const targetOrg = this.findTenantByIdOrSlug(requestedSlug);
        if (!targetOrg || targetOrg.id !== resolved.user.organizationId || !targetOrg.isActive) {
          return jsonResponse(null, 200);
        }
      }
      return jsonResponse(
        {
          session: {
            id: resolved.session.id,
            userId: resolved.session.userId,
            activeOrganizationId: resolved.session.activeOrganizationId,
            expiresAt: resolved.session.expiresAt.toISOString(),
          },
          user: {
            id: resolved.user.id,
            name: resolved.user.name,
            email: resolved.user.email,
            role: resolved.user.role,
            organizationId: resolved.user.organizationId,
          },
        },
        200,
      );
    }

    if (path === "/api/auth/reset-password" && method === "POST") {
      const body = await this.readJson(req);
      const token = String(body.token || "").trim();
      const newPassword = String(body.newPassword || "");

      if (!token) {
        return jsonResponse({ message: "Reset token is required" }, 400);
      }
      if (newPassword.length < 8) {
        return jsonResponse(
          { message: "Password must be at least 8 characters" },
          400,
        );
      }

      const key = `reset-password:${token}`;
      const record = this.verifications.get(key);
      if (!record || record.expiresAt.getTime() <= Date.now()) {
        if (record) this.verifications.delete(key);
        return jsonResponse({ code: "INVALID_TOKEN", message: "Invalid or expired token" }, 400);
      }

      const user = this.users.get(record.value);
      if (!user) {
        this.verifications.delete(key);
        return jsonResponse({ message: "User not found" }, 404);
      }

      user.passwordHash = hashSecret(newPassword);
      user.needsPasswordChange = false;
      this.verifications.delete(key);
      this.revokeUserSessionsInternal(user.id);

      return jsonResponse({ status: true }, 200);
    }

    if (path === "/api/auth/forget-password" && method === "POST") {
      const body = await this.readJson(req);
      const email = String(body.email || "").trim().toLowerCase();
      const user = Array.from(this.users.values()).find(
        (u) => u.email.toLowerCase() === email,
      );
      if (user) {
        const token = crypto.randomUUID().replace(/-/g, "");
        this.verifications.set(`reset-password:${token}`, {
          id: crypto.randomUUID(),
          identifier: `reset-password:${token}`,
          value: user.id,
          expiresAt: new Date(Date.now() + 3_600_000),
        });
        const org = user.organizationId ? this.tenants.get(user.organizationId) : undefined;
        const basePortal = org
          ? buildPortalUrl(org.slug, org.customDomain).replace(/\/login$/, "")
          : "http://localhost:3002";
        const resetUrl = `${basePortal}/reset-password?token=${token}`;
        try {
          this.mailCapture.record({
            from: "Church Khata Operations <noreply@churchkhata.test>",
            to: user.email,
            subject: `Church Khata — Password Reset`,
            text: `Reset your password at ${resetUrl}`,
            html: `<a href="${resetUrl}">Reset Password</a>`,
          });
        } catch {}
      }
      return jsonResponse({ status: true }, 200);
    }

    // =========================================================================
    // Super Admin Guard for all /api/v1/admin/* routes
    // =========================================================================
    if (path.startsWith("/api/v1/admin")) {
      const authResult = this.requireSuperAdmin(req);
      if (authResult instanceof Response) {
        return authResult;
      }
      const actor = authResult.user;

      // GET /api/v1/admin/tenants
      if (path === "/api/v1/admin/tenants" && method === "GET") {
        const list = Array.from(this.tenants.values()).map((t) =>
          this.buildTenantListItem(t),
        );
        return jsonResponse(list, 200);
      }

      // POST /api/v1/admin/tenants
      if (path === "/api/v1/admin/tenants" && method === "POST") {
        const body = await this.readJson(req);
        const name = String(body.name || "").trim();
        if (!name) {
          return jsonResponse({ message: "Tenant name is required" }, 400);
        }
        const slug = String(
          body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        )
          .trim()
          .toLowerCase();
        if (!SLUG_RE.test(slug)) {
          return jsonResponse({ message: "Invalid tenant slug" }, 400);
        }
        for (const existing of this.tenants.values()) {
          if (existing.slug.toLowerCase() === slug) {
            return jsonResponse({ message: "Slug already exists" }, 409);
          }
        }
        const plan: PlanTier = VALID_PLANS.includes(body.subscriptionPlan)
          ? body.subscriptionPlan
          : "STARTER";
        const now = new Date().toISOString();
        const tenant: StoredTenant = {
          id: crypto.randomUUID(),
          name,
          slug,
          denomination: String(body.denomination || "Independent"),
          customDomain: null,
          isNetworkHead: false,
          parentOrganizationId: null,
          subscriptionPlan: plan,
          status: "ACTIVE",
          isActive: true,
          contactEmail: String(body.contactEmail || `pastor@${slug}.org.np`),
          contactPhone: String(body.contactPhone || ""),
          city: body.city ? String(body.city) : null,
          country: body.country ? String(body.country) : "Nepal",
          notes: null,
          suspensionReason: null,
          archivedAt: null,
          trialEndsAt: null,
          subscriptionEndsAt: null,
          memberLimitOverride: null,
          branchLimitOverride: null,
          totalMembers: 0,
          createdAt: now,
          updatedAt: now,
        };
        this.tenants.set(tenant.id, tenant);
        const mainBranchId = crypto.randomUUID();
        this.branches.set(mainBranchId, {
          id: mainBranchId,
          organizationId: tenant.id,
          name: `${name} Main`,
          code: "MAIN-01",
          city: tenant.city || "Kathmandu",
          address: "",
          phone: tenant.contactPhone,
          email: tenant.contactEmail,
          isMainBranch: true,
          isActive: true,
        });
        this.recordAudit(actor, tenant, "TENANT_ONBOARDED", { slug: tenant.slug });
        return jsonResponse(this.buildTenantListItem(tenant), 201);
      }

      // GET /api/v1/admin/metrics
      if (path === "/api/v1/admin/metrics" && method === "GET") {
        const activeTenantsList = Array.from(this.tenants.values()).filter(
          (t) => t.status === "ACTIVE",
        );
        const totalBranches = Array.from(this.branches.values()).length;
        const totalCongregants = Array.from(this.tenants.values()).reduce(
          (sum, t) => sum + t.totalMembers,
          0,
        );
        const mrr = activeTenantsList.reduce(
          (sum, t) => sum + PLAN_LIMITS_MAP[t.subscriptionPlan].monthlyPriceNpr,
          0,
        );
        return jsonResponse(
          {
            activeTenants: activeTenantsList.length,
            totalBranches,
            totalCongregants,
            mrr,
            mrrCurrency: "NPR",
            uptimePercent: 99.98,
            systemHealth: "OPTIMAL",
          },
          200,
        );
      }

      // GET /api/v1/admin/audit-logs
      if (path === "/api/v1/admin/audit-logs" && method === "GET") {
        const tenantId = url.searchParams.get("tenantId");
        let logs = [...this.auditLogs];
        if (tenantId) {
          logs = logs.filter((l) => l.tenantId === tenantId);
        }
        logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        return jsonResponse(logs, 200);
      }

      // Match /api/v1/admin/tenants/:id/...
      const tenantMatch = path.match(/^\/api\/v1\/admin\/tenants\/([^/]+)(?:\/(.*))?$/);
      if (tenantMatch) {
        const tenantId = decodeURIComponent(tenantMatch[1] || "");
        const subPath = tenantMatch[2] || "";

        // Validate UUID/existence
        const tenant = UUID_RE.test(tenantId) ? this.tenants.get(tenantId) : undefined;
        if (!tenant) {
          return jsonResponse({ message: `Tenant '${tenantId}' not found` }, 404);
        }

        // Contract #1: GET /api/v1/admin/tenants/:id
        if (subPath === "" && method === "GET") {
          return jsonResponse(this.buildTenantDetail(tenant), 200);
        }

        // Contract #2: PATCH /api/v1/admin/tenants/:id
        if (subPath === "" && method === "PATCH") {
          const body = (await this.readJson(req)) as UpdateTenantPayload;

          if (body.name !== undefined && !String(body.name).trim()) {
            return jsonResponse({ message: "Tenant name cannot be empty" }, 400);
          }

          if (body.slug !== undefined) {
            const nextSlug = String(body.slug).trim().toLowerCase();
            if (!SLUG_RE.test(nextSlug)) {
              return jsonResponse({ message: "Invalid slug format" }, 400);
            }
            for (const other of this.tenants.values()) {
              if (other.id !== tenant.id && other.slug.toLowerCase() === nextSlug) {
                return jsonResponse({ message: "Slug already in use" }, 409);
              }
            }
            tenant.slug = nextSlug;
          }

          if (body.contactEmail !== undefined && body.contactEmail !== "") {
            if (!EMAIL_RE.test(String(body.contactEmail).trim())) {
              return jsonResponse({ message: "Invalid contactEmail format" }, 400);
            }
          }

          if (
            body.memberLimitOverride !== undefined &&
            body.memberLimitOverride !== null &&
            (typeof body.memberLimitOverride !== "number" || body.memberLimitOverride < 0)
          ) {
            return jsonResponse({ message: "memberLimitOverride must be non-negative" }, 400);
          }

          if (
            body.branchLimitOverride !== undefined &&
            body.branchLimitOverride !== null &&
            (typeof body.branchLimitOverride !== "number" || body.branchLimitOverride < 0)
          ) {
            return jsonResponse({ message: "branchLimitOverride must be non-negative" }, 400);
          }

          if (body.parentOrganizationId !== undefined) {
            if (body.parentOrganizationId === null || body.parentOrganizationId === "") {
              tenant.parentOrganizationId = null;
            } else {
              if (body.parentOrganizationId === tenant.id) {
                return jsonResponse({ message: "Organization cannot be its own parent" }, 400);
              }
              const parentOrg = this.tenants.get(body.parentOrganizationId);
              if (!parentOrg) {
                return jsonResponse({ message: "Parent organization not found" }, 404);
              }
              // Cycle detection
              let cursor: StoredTenant | undefined = parentOrg;
              const visited = new Set<string>([tenant.id]);
              while (cursor) {
                if (visited.has(cursor.id)) {
                  return jsonResponse(
                    { message: "Circular network hierarchy detected" },
                    400,
                  );
                }
                visited.add(cursor.id);
                cursor = cursor.parentOrganizationId
                  ? this.tenants.get(cursor.parentOrganizationId)
                  : undefined;
              }
              tenant.parentOrganizationId = parentOrg.id;
            }
          }

          if (body.name !== undefined) tenant.name = String(body.name).trim();
          if (body.denomination !== undefined) tenant.denomination = String(body.denomination);
          if (body.customDomain !== undefined) {
            tenant.customDomain = body.customDomain ? String(body.customDomain).trim() : null;
          }
          if (body.contactEmail !== undefined) tenant.contactEmail = String(body.contactEmail).trim();
          if (body.contactPhone !== undefined) tenant.contactPhone = String(body.contactPhone).trim();
          if (body.city !== undefined) tenant.city = body.city;
          if (body.country !== undefined) tenant.country = body.country;
          if (body.notes !== undefined) tenant.notes = body.notes;
          if (body.isNetworkHead !== undefined) tenant.isNetworkHead = Boolean(body.isNetworkHead);
          if (body.trialEndsAt !== undefined) tenant.trialEndsAt = body.trialEndsAt;
          if (body.subscriptionEndsAt !== undefined) tenant.subscriptionEndsAt = body.subscriptionEndsAt;
          if (body.memberLimitOverride !== undefined) tenant.memberLimitOverride = body.memberLimitOverride;
          if (body.branchLimitOverride !== undefined) tenant.branchLimitOverride = body.branchLimitOverride;

          tenant.updatedAt = new Date().toISOString();
          this.recordAudit(actor, tenant, "TENANT_PROFILE_UPDATED", {
            fields: Object.keys(body),
          });
          return jsonResponse(this.buildTenantDetail(tenant), 200);
        }

        // Contract #9 (Archive): DELETE /api/v1/admin/tenants/:id
        if (subPath === "" && method === "DELETE") {
          if (tenant.status === "ARCHIVED") {
            return jsonResponse(
              { success: true, id: tenant.id, status: tenant.status, archivedAt: tenant.archivedAt },
              200,
            );
          }
          tenant.isActive = false;
          tenant.status = "ARCHIVED";
          tenant.archivedAt = new Date().toISOString();
          tenant.updatedAt = tenant.archivedAt;
          const revokedCount = this.revokeTenantSessionsInternal(tenant.id);
          this.recordAudit(actor, tenant, "TENANT_ARCHIVED", { revokedCount });
          return jsonResponse(
            { success: true, id: tenant.id, status: "ARCHIVED", archivedAt: tenant.archivedAt },
            200,
          );
        }

        // Contract #9 (Restore): POST /api/v1/admin/tenants/:id/restore
        if (subPath === "restore" && method === "POST") {
          tenant.isActive = true;
          tenant.status = "ACTIVE";
          tenant.archivedAt = null;
          tenant.suspensionReason = null;
          tenant.updatedAt = new Date().toISOString();
          this.recordAudit(actor, tenant, "TENANT_RESTORED", {
            restoredSlug: tenant.slug,
          });
          return jsonResponse(this.buildTenantDetail(tenant), 200);
        }

        // Contract #3: POST /api/v1/admin/tenants/:id/password-reset
        if (subPath === "password-reset" && method === "POST") {
          const body = (await this.readJson(req)) as SendPasswordResetPayload;
          const mode: PasswordResetMode = body.mode || "reset_link";
          if (mode !== "reset_link" && mode !== "temp_password") {
            return jsonResponse({ message: "Invalid password reset mode" }, 400);
          }
          if (body.email !== undefined && !EMAIL_RE.test(String(body.email).trim())) {
            return jsonResponse({ message: "Invalid email format" }, 400);
          }

          let targetUser: StoredUser | undefined;
          if (body.userId) {
            const candidate = this.users.get(body.userId);
            if (!candidate || candidate.organizationId !== tenant.id) {
              return jsonResponse(
                { message: "Target user not found in this tenant" },
                404,
              );
            }
            targetUser = candidate;
          } else if (body.email) {
            const norm = body.email.trim().toLowerCase();
            const candidate = Array.from(this.users.values()).find(
              (u) => u.email.toLowerCase() === norm && u.organizationId === tenant.id,
            );
            if (!candidate) {
              return jsonResponse(
                { message: "Target user email not found in this tenant" },
                404,
              );
            }
            targetUser = candidate;
          } else {
            const tenantUsers = Array.from(this.users.values()).filter(
              (u) => u.organizationId === tenant.id,
            );
            targetUser =
              tenantUsers.find(
                (u) =>
                  u.email.toLowerCase() === tenant.contactEmail.toLowerCase() ||
                  u.role === "PASTOR" ||
                  u.organizationRole === "owner",
              ) || tenantUsers[0];
          }

          if (!targetUser) {
            return jsonResponse(
              { message: "No user available in this tenant for password reset" },
              404,
            );
          }

          const portalUrl = buildPortalUrl(tenant.slug, tenant.customDomain);
          const portalOrigin = portalUrl.replace(/\/login$/, "");

          if (mode === "reset_link") {
            const token = crypto.randomUUID().replace(/-/g, "");
            const expiresAt = new Date(Date.now() + 3_600_000);
            this.verifications.set(`reset-password:${token}`, {
              id: crypto.randomUUID(),
              identifier: `reset-password:${token}`,
              value: targetUser.id,
              expiresAt,
            });
            const resetUrl = `${portalOrigin}/reset-password?token=${token}`;

            try {
              const captured = this.mailCapture.record({
                from: "Church Khata Operations <noreply@churchkhata.test>",
                to: targetUser.email,
                subject: `Church Khata — Password Reset for ${tenant.name}`,
                text: `Hello ${targetUser.name},\nReset your password using this link: ${resetUrl}\nPortal Login URL: ${portalUrl}`,
                html: `<p>Hello ${targetUser.name},</p><a href="${resetUrl}">Reset Password</a>`,
              });
              this.recordAudit(actor, tenant, "PASSWORD_RESET_EMAIL_SENT", {
                targetUserId: targetUser.id,
                recipientEmail: targetUser.email,
                mode,
              });
              return jsonResponse(
                {
                  success: true,
                  emailSent: true,
                  mode,
                  recipientEmail: targetUser.email,
                  targetUserId: targetUser.id,
                  targetUserName: targetUser.name,
                  expiresAt: expiresAt.toISOString(),
                  messageId: captured.messageId,
                },
                200,
              );
            } catch (err: any) {
              this.recordAudit(
                actor,
                tenant,
                "PASSWORD_RESET_EMAIL_FAILED",
                { targetUserId: targetUser.id, mode, error: err?.message },
                "WARNING",
              );
              return jsonResponse(
                {
                  success: false,
                  emailSent: false,
                  mode,
                  recipientEmail: targetUser.email,
                  targetUserId: targetUser.id,
                  targetUserName: targetUser.name,
                  error: err?.message || "SMTP delivery failed",
                },
                200,
              );
            }
          } else {
            const tempPassword = `Ck#${crypto.randomUUID().slice(0, 8)}!9`;
            targetUser.passwordHash = hashSecret(tempPassword);
            targetUser.needsPasswordChange = true;
            this.revokeUserSessionsInternal(targetUser.id);

            try {
              const captured = this.mailCapture.record({
                from: "Church Khata Operations <noreply@churchkhata.test>",
                to: targetUser.email,
                subject: `Church Khata — Temporary Password Reset for ${tenant.name}`,
                text: `Hello ${targetUser.name},\nTemporary Password: ${tempPassword}\nPortal Login URL: ${portalUrl}`,
                html: `<p>Hello ${targetUser.name},</p><span>${tempPassword}</span><a href="${portalUrl}">Sign in</a>`,
              });
              this.recordAudit(actor, tenant, "PASSWORD_RESET_TEMP_ISSUED", {
                targetUserId: targetUser.id,
                recipientEmail: targetUser.email,
                mode,
              });
              return jsonResponse(
                {
                  success: true,
                  emailSent: true,
                  mode,
                  recipientEmail: targetUser.email,
                  targetUserId: targetUser.id,
                  targetUserName: targetUser.name,
                  messageId: captured.messageId,
                },
                200,
              );
            } catch (err: any) {
              this.recordAudit(
                actor,
                tenant,
                "PASSWORD_RESET_EMAIL_FAILED",
                { targetUserId: targetUser.id, mode, error: err?.message },
                "WARNING",
              );
              return jsonResponse(
                {
                  success: false,
                  emailSent: false,
                  mode,
                  recipientEmail: targetUser.email,
                  targetUserId: targetUser.id,
                  targetUserName: targetUser.name,
                  error: err?.message || "SMTP delivery failed",
                },
                200,
              );
            }
          }
        }

        // Contract #4: GET /api/v1/admin/tenants/:id/users
        if (subPath === "users" && method === "GET") {
          return jsonResponse(this.buildTenantDetail(tenant).users, 200);
        }

        // Contract #11: POST /api/v1/admin/tenants/:id/users
        if (subPath === "users" && method === "POST") {
          const body = (await this.readJson(req)) as CreateTenantUserPayload;
          const name = String(body.name || "").trim();
          const email = String(body.email || "").trim().toLowerCase();
          const role = body.role;

          if (!name) {
            return jsonResponse({ message: "User name is required" }, 400);
          }
          if (!EMAIL_RE.test(email)) {
            return jsonResponse({ message: "Valid email is required" }, 400);
          }
          if (!VALID_ROLES.includes(role)) {
            return jsonResponse({ message: "Invalid user role" }, 400);
          }
          if (body.pin !== undefined && !/^\d{4}$/.test(String(body.pin))) {
            return jsonResponse({ message: "PIN must be exactly 4 digits" }, 400);
          }

          for (const existing of this.users.values()) {
            if (existing.email.toLowerCase() === email) {
              return jsonResponse({ message: "Email already exists" }, 409);
            }
          }

          if (body.branchId) {
            const branch = this.branches.get(body.branchId);
            if (!branch || branch.organizationId !== tenant.id) {
              return jsonResponse(
                { message: "Branch does not belong to this tenant" },
                404,
              );
            }
          }

          const tempPassword = `Staff#${crypto.randomUUID().slice(0, 8)}!`;
          const pin = body.pin || String(Math.floor(1000 + Math.random() * 9000));
          const newUser: StoredUser = {
            id: crypto.randomUUID(),
            name,
            email,
            passwordHash: hashSecret(tempPassword),
            pinHash: hashSecret(pin),
            role,
            organizationRole: role === "PASTOR" || role === "CHURCH_HEAD" ? "owner" : "member",
            organizationId: tenant.id,
            branchId: body.branchId || null,
            emailVerified: true,
            needsPasswordChange: true,
            banned: false,
            banReason: null,
            banExpires: null,
            createdAt: new Date().toISOString(),
          };
          this.users.set(newUser.id, newUser);

          const portalUrl = buildPortalUrl(tenant.slug, tenant.customDomain);
          let emailSent = false;
          let messageId: string | undefined;
          let error: string | undefined;
          try {
            const captured = this.mailCapture.record({
              from: "Church Khata Operations <noreply@churchkhata.test>",
              to: newUser.email,
              subject: `Church Khata — Staff Account Created for ${tenant.name}`,
              text: `Hello ${newUser.name},\nRole: ${role}\nTemporary Password: ${tempPassword}\nCounter 2 PIN: ${pin}\nPortal Login URL: ${portalUrl}`,
              html: `<p>Hello ${newUser.name},</p><a href="${portalUrl}">Sign in</a>`,
            });
            emailSent = true;
            messageId = captured.messageId;
          } catch (err: any) {
            error = err?.message;
          }

          this.recordAudit(
            actor,
            tenant,
            "TENANT_USER_PROVISIONED",
            { userId: newUser.id, email: newUser.email, role, emailSent },
            emailSent ? "SUCCESS" : "WARNING",
          );

          const summary: TenantUserSummary = {
            id: newUser.id,
            name: newUser.name,
            email: newUser.email,
            role: newUser.role,
            organizationRole: newUser.organizationRole,
            emailVerified: newUser.emailVerified,
            needsPasswordChange: newUser.needsPasswordChange,
            banned: newUser.banned,
            banReason: newUser.banReason,
            banExpires: null,
            activeSessionsCount: 0,
            pinConfigured: true,
            createdAt: newUser.createdAt,
          };

          return jsonResponse({ user: summary, emailSent, messageId, error }, 201);
        }

        // Contract #5: PATCH /api/v1/admin/tenants/:id/users/:userId/ban
        const banMatch = subPath.match(/^users\/([^/]+)\/ban$/);
        if (banMatch && method === "PATCH") {
          const targetUserId = decodeURIComponent(banMatch[1] || "");
          const targetUser = this.users.get(targetUserId);
          if (!targetUser || targetUser.organizationId !== tenant.id) {
            return jsonResponse({ message: "User not found in tenant" }, 404);
          }
          const body = (await this.readJson(req)) as BanUserPayload;
          if (typeof body.banned !== "boolean") {
            return jsonResponse({ message: "banned boolean is required" }, 400);
          }

          let parsedBanExpires: Date | null = null;
          if (
            body.banned &&
            body.expiresAt !== undefined &&
            body.expiresAt !== null &&
            body.expiresAt !== ""
          ) {
            if (typeof body.expiresAt !== "string") {
              return jsonResponse({ message: "expiresAt must be an ISO date string" }, 400);
            }
            const parsed = new Date(body.expiresAt);
            if (Number.isNaN(parsed.getTime())) {
              return jsonResponse({ message: "Invalid expiresAt date" }, 400);
            }
            parsedBanExpires = parsed;
          }

          targetUser.banned = body.banned;
          if (body.banned) {
            targetUser.banReason = body.reason ? String(body.reason).trim() : "Banned by Super Admin";
            targetUser.banExpires = parsedBanExpires;
            this.revokeUserSessionsInternal(targetUser.id);
          } else {
            targetUser.banReason = null;
            targetUser.banExpires = null;
          }

          this.recordAudit(actor, tenant, body.banned ? "USER_BANNED" : "USER_UNBANNED", {
            targetUserId: targetUser.id,
            reason: targetUser.banReason,
          });

          return jsonResponse(
            {
              id: targetUser.id,
              banned: targetUser.banned,
              banReason: targetUser.banReason,
              banExpires: targetUser.banExpires ? targetUser.banExpires.toISOString() : null,
            },
            200,
          );
        }

        // Contract #12: POST /api/v1/admin/tenants/:id/users/:userId/reset-pin
        const resetPinMatch = subPath.match(/^users\/([^/]+)\/reset-pin$/);
        if (resetPinMatch && method === "POST") {
          const targetUserId = decodeURIComponent(resetPinMatch[1] || "");
          const targetUser = this.users.get(targetUserId);
          if (!targetUser || targetUser.organizationId !== tenant.id) {
            return jsonResponse({ message: "User not found in tenant" }, 404);
          }
          const newPin = String(Math.floor(1000 + Math.random() * 9000));
          targetUser.pinHash = hashSecret(newPin);
          const portalUrl = buildPortalUrl(tenant.slug, tenant.customDomain);

          try {
            const captured = this.mailCapture.record({
              from: "Church Khata Operations <noreply@churchkhata.test>",
              to: targetUser.email,
              subject: `Church Khata — Counter 2 PIN Reset for ${tenant.name}`,
              text: `Hello ${targetUser.name},\nVerifier PIN: ${newPin}\nPortal Login: ${portalUrl}`,
              html: `<p>Hello ${targetUser.name},</p><span>${newPin}</span>`,
            });
            this.recordAudit(actor, tenant, "USER_PIN_RESET", {
              targetUserId: targetUser.id,
              recipientEmail: targetUser.email,
            });
            return jsonResponse(
              {
                success: true,
                emailSent: true,
                recipientEmail: targetUser.email,
                messageId: captured.messageId,
              },
              200,
            );
          } catch (err: any) {
            this.recordAudit(
              actor,
              tenant,
              "USER_PIN_RESET_FAILED",
              { targetUserId: targetUser.id, error: err?.message },
              "WARNING",
            );
            return jsonResponse(
              {
                success: false,
                emailSent: false,
                recipientEmail: targetUser.email,
                error: err?.message || "SMTP error",
              },
              200,
            );
          }
        }

        // Contract #6: POST /api/v1/admin/tenants/:id/users/:userId/revoke-sessions
        const revokeUserMatch = subPath.match(/^users\/([^/]+)\/revoke-sessions$/);
        if (revokeUserMatch && method === "POST") {
          const targetUserId = decodeURIComponent(revokeUserMatch[1] || "");
          const targetUser = this.users.get(targetUserId);
          if (!targetUser || targetUser.organizationId !== tenant.id) {
            return jsonResponse({ message: "User not found in tenant" }, 404);
          }
          const revokedCount = this.revokeUserSessionsInternal(targetUser.id);
          this.recordAudit(actor, tenant, "USER_SESSIONS_REVOKED", {
            targetUserId: targetUser.id,
            revokedCount,
          });
          return jsonResponse({ success: true, revokedCount }, 200);
        }

        // Contract #6: POST /api/v1/admin/tenants/:id/revoke-sessions
        if (subPath === "revoke-sessions" && method === "POST") {
          const revokedCount = this.revokeTenantSessionsInternal(tenant.id);
          this.recordAudit(actor, tenant, "TENANT_SESSIONS_REVOKED", { revokedCount });
          return jsonResponse({ success: true, revokedCount }, 200);
        }

        // Contract #7: PATCH /api/v1/admin/tenants/:id/status
        if (subPath === "status" && method === "PATCH") {
          const body = (await this.readJson(req)) as UpdateStatusPayload;
          if (body.status !== "ACTIVE" && body.status !== "SUSPENDED") {
            return jsonResponse(
              { message: "status must be ACTIVE or SUSPENDED" },
              400,
            );
          }
          if (body.reason !== undefined && String(body.reason).length > 500) {
            return jsonResponse(
              { message: "reason cannot exceed 500 characters" },
              400,
            );
          }

          tenant.status = body.status;
          tenant.isActive = body.status === "ACTIVE";
          if (body.status === "SUSPENDED") {
            tenant.suspensionReason = body.reason ? body.reason.trim() || null : null;
            const revokedCount = this.revokeTenantSessionsInternal(tenant.id);
            this.recordAudit(actor, tenant, "TENANT_SUSPENDED", {
              reason: tenant.suspensionReason,
              revokedCount,
            });
          } else {
            tenant.suspensionReason = null;
            tenant.archivedAt = null;
            this.recordAudit(actor, tenant, "TENANT_ACTIVATED", {});
          }
          tenant.updatedAt = new Date().toISOString();
          return jsonResponse(this.buildTenantDetail(tenant), 200);
        }

        // Contract #8: PATCH /api/v1/admin/tenants/:id/plan
        if (subPath === "plan" && method === "PATCH") {
          const body = (await this.readJson(req)) as UpdatePlanPayload;
          if (typeof body.plan !== "string" || !VALID_PLANS.includes(body.plan)) {
            return jsonResponse(
              { message: "plan must be STARTER, GROWTH, or ENTERPRISE" },
              400,
            );
          }
          const previousPlan = tenant.subscriptionPlan;
          tenant.subscriptionPlan = body.plan;
          tenant.updatedAt = new Date().toISOString();
          this.recordAudit(actor, tenant, "TENANT_PLAN_UPDATED", {
            previousPlan,
            newPlan: body.plan,
          });
          return jsonResponse(this.buildTenantDetail(tenant), 200);
        }

        // Contract #13: POST /api/v1/admin/tenants/:id/branches
        if (subPath === "branches" && method === "POST") {
          const body = (await this.readJson(req)) as CreateTenantBranchPayload;
          const name = String(body.name || "").trim();
          const city = String(body.city || "").trim();
          if (!name || !city) {
            return jsonResponse({ message: "Branch name and city are required" }, 400);
          }

          const existingBranches = Array.from(this.branches.values()).filter(
            (b) => b.organizationId === tenant.id,
          );
          const maxBranches =
            tenant.branchLimitOverride ??
            PLAN_LIMITS_MAP[tenant.subscriptionPlan].maxBranches;
          if (existingBranches.length >= maxBranches) {
            return jsonResponse(
              {
                message: `Branch quota exceeded for plan ${tenant.subscriptionPlan} (max ${maxBranches})`,
              },
              400,
            );
          }

          const code = body.code
            ? String(body.code).trim().toUpperCase()
            : `BR-${String(existingBranches.length + 1).padStart(2, "0")}`;

          if (existingBranches.some((b) => b.code.toUpperCase() === code)) {
            return jsonResponse(
              { message: `Branch code '${code}' already exists in this tenant` },
              409,
            );
          }

          const branch: StoredBranch = {
            id: crypto.randomUUID(),
            organizationId: tenant.id,
            name,
            code,
            city,
            address: body.address ? String(body.address) : "",
            phone: body.phone ? String(body.phone) : "",
            email: body.email ? String(body.email) : "",
            isMainBranch: Boolean(body.isMainBranch),
            isActive: true,
          };
          this.branches.set(branch.id, branch);
          this.recordAudit(actor, tenant, "TENANT_BRANCH_CREATED", {
            branchId: branch.id,
            code: branch.code,
          });

          const { organizationId: _orgId, ...summary } = branch;
          return jsonResponse(summary, 201);
        }
      }

      return jsonResponse({ message: `Unknown admin endpoint: ${method} ${path}` }, 404);
    }

    return jsonResponse({ message: `Not found: ${method} ${path}` }, 404);
  }
}
