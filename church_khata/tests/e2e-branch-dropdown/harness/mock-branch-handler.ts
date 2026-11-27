import {
  PLAN_LIMITS_MAP,
  type ActorFixture,
  type BranchDropdownFixtures,
  type BranchFixture,
  type FundFixture,
  type TenantFixture,
} from "./fixtures";
import type {
  AuditLogRecord,
  BranchRecord,
  MemberRecord,
  PlanTier,
  TenantDetailRecord,
  FinanceVoucherRecord,
} from "./types";

interface StoredSession {
  token: string;
  userId: string;
  activeOrganizationId: string | null;
  expiresAt: number;
}

const LEADERSHIP_ROLES = new Set([
  "CHURCH_HEAD",
  "PASTOR",
  "OWNER",
  "ADMIN",
  "SUPER_ADMIN",
  "SUPERADMIN",
]);

const RESTRICTED_ROLES = new Set(["BRANCH_HEAD", "TREASURER", "MEMBER"]);

const SUPER_ADMIN_ROLES = new Set(["SUPER_ADMIN", "SUPERADMIN"]);

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...(extraHeaders || {}),
    },
  });
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function assertOptionalString(
  value: unknown,
  fieldLabel: string,
  allowNull = false,
): Response | null {
  if (value === undefined) return null;
  if (value === null) {
    return allowNull
      ? null
      : jsonResponse({ message: `${fieldLabel} must be a string.` }, 400);
  }
  if (typeof value !== "string") {
    return jsonResponse({ message: `${fieldLabel} must be a string.` }, 400);
  }
  return null;
}

function parseRoles(roleValue: unknown): string[] {
  return String(roleValue || "")
    .split(",")
    .map((r) => r.trim().toUpperCase())
    .filter(Boolean);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isUuidLike(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

export class MockBranchHandler {
  private tenants = new Map<string, TenantFixture & { branchLimitOverride?: number | null }>();
  private branches = new Map<string, BranchRecord>();
  private actorsById = new Map<string, ActorFixture>();
  private actorsByEmail = new Map<string, ActorFixture>();
  private sessions = new Map<string, StoredSession>();
  private funds = new Map<string, FundFixture>();
  private vouchers: FinanceVoucherRecord[] = [];
  private members: MemberRecord[] = [];
  private auditLogs: AuditLogRecord[] = [];
  private voucherSeq = 0;

  constructor(private readonly fixtures: BranchDropdownFixtures) {
    for (const t of [fixtures.tenantStarter, fixtures.tenantGrowth, fixtures.tenantOther]) {
      this.tenants.set(t.id, { ...t, branches: [], funds: [] });
      for (const b of t.branches) {
        this.seedBranch(b);
      }
      for (const f of t.funds) {
        this.funds.set(f.id, { ...f });
      }
    }

    const allActors = [
      fixtures.superAdmin,
      fixtures.starterChurchHead,
      fixtures.churchHead,
      fixtures.pastor,
      fixtures.branchHead,
      fixtures.treasurer,
      fixtures.member,
      fixtures.otherPastor,
    ];
    for (const a of allActors) {
      this.actorsById.set(a.id, { ...a });
      this.actorsByEmail.set(a.email.toLowerCase(), { ...a });
    }
  }

  private seedBranch(b: BranchFixture): void {
    const now = new Date().toISOString();
    this.branches.set(b.id, {
      id: b.id,
      organizationId: b.organizationId,
      name: b.name,
      code: b.code,
      city: b.city,
      address: b.address,
      phone: b.phone,
      email: b.email,
      isMainBranch: b.isMainBranch,
      isActive: b.isActive,
      parentBranchId: b.parentBranchId,
      parentBranchName: null,
      childrenCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  private listOrgBranches(orgId: string): BranchRecord[] {
    const raw = Array.from(this.branches.values()).filter((b) => b.organizationId === orgId);
    const byId = new Map(raw.map((b) => [b.id, b]));
    const childCounts = new Map<string, number>();
    for (const b of raw) {
      if (b.parentBranchId) {
        childCounts.set(b.parentBranchId, (childCounts.get(b.parentBranchId) || 0) + 1);
      }
    }

    const enriched = raw.map((b) => ({
      ...b,
      parentBranchName: b.parentBranchId ? byId.get(b.parentBranchId)?.name || null : null,
      childrenCount: childCounts.get(b.id) || 0,
    }));

    enriched.sort((a, b) => {
      if (a.isMainBranch !== b.isMainBranch) return a.isMainBranch ? -1 : 1;
      const aHasParent = Boolean(a.parentBranchId);
      const bHasParent = Boolean(b.parentBranchId);
      if (aHasParent !== bHasParent) return aHasParent ? 1 : -1;
      if (a.parentBranchId && b.parentBranchId && a.parentBranchId !== b.parentBranchId) {
        return a.parentBranchId.localeCompare(b.parentBranchId);
      }
      return a.name.localeCompare(b.name);
    });

    return enriched;
  }

  private parseSession(req: Request): { session: StoredSession; user: ActorFixture } | null {
    const cookieHeader = req.headers.get("cookie") || "";
    const match = cookieHeader.match(/better-auth\.session_token=([^;]+)/);
    if (!match) return null;
    const token = match[1]?.trim();
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session || session.expiresAt < Date.now()) return null;
    const user = this.actorsById.get(session.userId);
    if (!user) return null;
    return { session, user };
  }

  private resolveTenant(req: Request, session: StoredSession | null): { tenant?: TenantFixture & { branchLimitOverride?: number | null }; error?: Response } {
    const rawId = req.headers.get("x-tenant-id")?.trim();
    const rawSlug = req.headers.get("x-tenant-slug")?.trim();

    const candidate =
      rawId && rawId !== "default-tenant"
        ? rawId
        : rawSlug && rawSlug !== "default-tenant"
        ? rawSlug
        : session?.activeOrganizationId || null;

    if (!candidate || candidate === "default-tenant") {
      return {
        error: jsonResponse({ message: `Tenant organization "${rawId || "default-tenant"}" not found.` }, 404),
      };
    }

    let found = this.tenants.get(candidate);
    if (!found) {
      const lower = candidate.toLowerCase();
      for (const t of this.tenants.values()) {
        if (t.slug.toLowerCase() === lower) {
          found = t;
          break;
        }
      }
    }

    if (!found) {
      return {
        error: jsonResponse({ message: `Tenant organization "${candidate}" not found.` }, 404),
      };
    }

    if (session) {
      const user = this.actorsById.get(session.userId);
      const isSuper = user && SUPER_ADMIN_ROLES.has(user.role.toUpperCase());
      if (!isSuper && user?.organizationId && user.organizationId !== found.id) {
        return {
          error: jsonResponse({ message: "Forbidden: cross-tenant session access denied." }, 403),
        };
      }
    }

    return { tenant: found };
  }

  private buildTenantDetail(t: TenantFixture & { branchLimitOverride?: number | null }): TenantDetailRecord {
    const orgBranches = this.listOrgBranches(t.id);
    const orgUsers = Array.from(this.actorsById.values())
      .filter((u) => u.organizationId === t.id)
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        organizationRole: u.organizationRole,
      }));
    return {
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
      branchesCount: orgBranches.length,
      totalMembers: this.members.filter((m) => m.organizationId === t.id).length,
      activeSessionsCount: 1,
      createdAt: new Date().toISOString(),
      contactEmail: t.contactEmail,
      contactPhone: t.contactPhone,
      city: t.city,
      country: t.country,
      notes: t.notes,
      branchLimitOverride: t.branchLimitOverride ?? null,
      planLimits: PLAN_LIMITS_MAP[t.subscriptionPlan],
      branches: orgBranches,
      users: orgUsers,
      recentAuditLogs: this.auditLogs.filter((l) => l.tenantId === t.id),
    };
  }

  private authorizeChurchLeadership(
    actor: ActorFixture,
    actionVerb: "add" | "update",
  ): Response | null {
    if ((actor as ActorFixture & { banned?: boolean }).banned === true) {
      return jsonResponse({ message: "Forbidden: account is banned." }, 403);
    }

    const userRoles = parseRoles(actor.role);
    const isSuperAdmin = userRoles.some((r) => SUPER_ADMIN_ROLES.has(r));
    if (isSuperAdmin) return null;

    const memberRoles = parseRoles(actor.organizationRole);
    const hasPrimaryUserLeadership = userRoles.some((r) => LEADERSHIP_ROLES.has(r));
    const hasExplicitRestrictedUserRole =
      userRoles.some((r) => RESTRICTED_ROLES.has(r)) && !hasPrimaryUserLeadership;
    const memberHasRestrictedRole = memberRoles.some((r) => RESTRICTED_ROLES.has(r));
    const scopedRoles = [...userRoles, ...memberRoles];
    const hasLeadership =
      !hasExplicitRestrictedUserRole &&
      !memberHasRestrictedRole &&
      scopedRoles.some((r) => LEADERSHIP_ROLES.has(r));

    if (!hasLeadership) {
      return jsonResponse(
        {
          message: `Forbidden: only Head Church leadership (CHURCH_HEAD) can ${actionVerb} branches or छोरी मण्डली.`,
        },
        403,
      );
    }
    return null;
  }

  private createBranchForOrg(
    tenant: TenantFixture & { branchLimitOverride?: number | null },
    body: any,
    actor: ActorFixture,
  ): Response {
    if (!isPlainObject(body)) {
      return jsonResponse({ message: "Branch payload must be an object." }, 400);
    }
    if (body.name !== undefined && typeof body.name !== "string") {
      return jsonResponse({ message: "Branch name must be a string." }, 400);
    }
    if (typeof body.name !== "string" || !body.name.trim()) {
      return jsonResponse({ message: "Branch name is required." }, 400);
    }
    const codeErr = assertOptionalString(body.code, "code");
    if (codeErr) return codeErr;
    if (body.city !== undefined && (typeof body.city !== "string" || !body.city.trim())) {
      return jsonResponse({ message: "Branch city is required." }, 400);
    }
    const addressErr = assertOptionalString(body.address, "address");
    if (addressErr) return addressErr;
    const phoneErr = assertOptionalString(body.phone, "phone");
    if (phoneErr) return phoneErr;
    const emailErr = assertOptionalString(body.email, "Branch email");
    if (emailErr) return emailErr;
    if (body.isMainBranch !== undefined && typeof body.isMainBranch !== "boolean") {
      return jsonResponse({ message: "isMainBranch must be a boolean." }, 400);
    }
    const parentErr = assertOptionalString(body.parentBranchId, "parentBranchId", true);
    if (parentErr) return parentErr;

    if (typeof body.email === "string" && body.email.trim() && !isValidEmail(body.email.trim())) {
      return jsonResponse({ message: "Invalid branch email format." }, 400);
    }

    const existing = this.listOrgBranches(tenant.id);
    const parentId =
      typeof body.parentBranchId === "string" && body.parentBranchId.trim()
        ? body.parentBranchId.trim()
        : null;

    let parentBranch: BranchRecord | undefined;
    if (parentId) {
      if (body.isMainBranch === true) {
        return jsonResponse(
          { message: "A sub-branch cannot be designated as the main branch." },
          400,
        );
      }
      parentBranch = existing.find((b) => b.id === parentId);
      if (!parentBranch) {
        return jsonResponse(
          { message: `Parent branch "${parentId}" not found for this church.` },
          404,
        );
      }
      if (parentBranch.parentBranchId) {
        return jsonResponse(
          {
            message: `Branch "${parentBranch.name}" is already a sub-branch. Maximum 1 level of hierarchy permitted.`,
          },
          400,
        );
      }
    }

    const planLimits = PLAN_LIMITS_MAP[tenant.subscriptionPlan];
    const maxBranches =
      typeof tenant.branchLimitOverride === "number"
        ? tenant.branchLimitOverride
        : planLimits.maxBranches;

    if (existing.length >= maxBranches) {
      return jsonResponse(
        {
          message: `Branch limit (${maxBranches}) reached for the ${tenant.subscriptionPlan} plan. Upgrade the plan or increase branchLimitOverride.`,
        },
        400,
      );
    }

    let code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!code) {
      let seq = existing.length + 1;
      do {
        code = `BR-${String(seq).padStart(2, "0")}`;
        seq++;
      } while (existing.some((b) => b.code.toUpperCase() === code));
    }

    if (existing.some((b) => b.code.toUpperCase() === code)) {
      return jsonResponse(
        { message: `A branch with code "${code}" already exists for this church.` },
        409,
      );
    }

    const rawEmail = typeof body.email === "string" ? body.email.trim() : "";
    const normalizedEmail = rawEmail.toLowerCase();
    if (
      normalizedEmail &&
      existing.some((b) => b.email && b.email.trim().toLowerCase() === normalizedEmail)
    ) {
      return jsonResponse(
        { message: `A branch with email "${rawEmail}" already exists for this church.` },
        409,
      );
    }

    const normalizedPhone = typeof body.phone === "string" ? body.phone.trim() : "";
    if (
      normalizedPhone &&
      existing.some((b) => b.phone && b.phone.trim() === normalizedPhone)
    ) {
      return jsonResponse(
        { message: `A branch with phone number "${normalizedPhone}" already exists for this church.` },
        409,
      );
    }

    const normalizedAddress = typeof body.address === "string" ? body.address.trim() : "";
    const normalizedCity =
      typeof body.city === "string" && body.city.trim()
        ? body.city.trim()
        : tenant.city || "Kathmandu";

    const now = new Date().toISOString();
    const created: BranchRecord = {
      id: crypto.randomUUID(),
      organizationId: tenant.id,
      name: body.name.trim(),
      code,
      city: normalizedCity,
      address: normalizedAddress,
      phone: normalizedPhone,
      email: normalizedEmail,
      isMainBranch: Boolean(body.isMainBranch),
      isActive: true,
      parentBranchId: parentId,
      parentBranchName: parentBranch ? parentBranch.name : null,
      childrenCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    this.branches.set(created.id, created);
    this.auditLogs.push({
      id: crypto.randomUUID(),
      timestamp: now,
      actorName: actor.name,
      actorRole: actor.role,
      tenantId: tenant.id,
      tenantName: tenant.name,
      action: "TENANT_BRANCH_CREATED",
      details: { branchId: created.id, code: created.code, name: created.name },
      ipAddress: "127.0.0.1",
      status: "SUCCESS",
    });

    return jsonResponse(created, 201);
  }

  private updateBranchForOrg(
    tenant: TenantFixture & { branchLimitOverride?: number | null },
    branchId: string,
    body: any,
    actor: ActorFixture,
  ): Response {
    if (!isPlainObject(body)) {
      return jsonResponse({ message: "Branch update payload must be an object." }, 400);
    }

    const current = this.branches.get(branchId);
    if (!current || current.organizationId !== tenant.id) {
      return jsonResponse({ message: `Branch "${branchId}" not found for this church.` }, 404);
    }

    const orgBranches = this.listOrgBranches(tenant.id);
    const currentEnriched = orgBranches.find((b) => b.id === branchId)!;

    const nameErr = assertOptionalString(body.name, "Branch name");
    if (nameErr) return nameErr;
    const codeErr = assertOptionalString(body.code, "code");
    if (codeErr) return codeErr;
    const cityErr = assertOptionalString(body.city, "Branch city");
    if (cityErr) return cityErr;
    const addressErr = assertOptionalString(body.address, "address", true);
    if (addressErr) return addressErr;
    const phoneErr = assertOptionalString(body.phone, "phone", true);
    if (phoneErr) return phoneErr;
    const emailErr = assertOptionalString(body.email, "Branch email", true);
    if (emailErr) return emailErr;
    const parentErr = assertOptionalString(body.parentBranchId, "parentBranchId", true);
    if (parentErr) return parentErr;

    if (body.name !== undefined && !body.name.trim()) {
      return jsonResponse({ message: "Branch name cannot be empty." }, 400);
    }
    if (body.city !== undefined && !body.city.trim()) {
      return jsonResponse({ message: "Branch city cannot be empty." }, 400);
    }
    if (body.code !== undefined && !body.code.trim()) {
      return jsonResponse({ message: "Branch code cannot be empty." }, 400);
    }
    if (body.isMainBranch !== undefined && typeof body.isMainBranch !== "boolean") {
      return jsonResponse({ message: "isMainBranch must be a boolean." }, 400);
    }
    if (body.isActive !== undefined && typeof body.isActive !== "boolean") {
      return jsonResponse({ message: "isActive must be a boolean." }, 400);
    }
    if (typeof body.email === "string" && body.email.trim() && !isValidEmail(body.email.trim())) {
      return jsonResponse({ message: "Invalid branch email format." }, 400);
    }

    let nextParentId: string | null = current.parentBranchId;
    if (body.parentBranchId !== undefined) {
      if (body.parentBranchId === null || body.parentBranchId === "") {
        nextParentId = null;
      } else {
        nextParentId = body.parentBranchId.trim() || null;
      }
    }

    if (nextParentId === branchId) {
      return jsonResponse({ message: "A branch cannot be set as its own parent." }, 400);
    }

    let nextParentBranch: BranchRecord | undefined;
    if (nextParentId) {
      nextParentBranch = orgBranches.find((b) => b.id === nextParentId);
      if (!nextParentBranch) {
        return jsonResponse(
          { message: `Parent branch "${nextParentId}" not found for this church.` },
          404,
        );
      }
      if (nextParentBranch.parentBranchId) {
        return jsonResponse(
          {
            message: `Branch "${nextParentBranch.name}" is already a sub-branch. Maximum 1 level of hierarchy permitted.`,
          },
          400,
        );
      }
      if ((currentEnriched.childrenCount || 0) > 0) {
        return jsonResponse(
          {
            message: `Branch "${current.name}" already has छोरी मण्डली sub-branches and cannot become a sub-branch itself.`,
          },
          400,
        );
      }
    }

    const nextIsMainBranch =
      body.isMainBranch !== undefined ? body.isMainBranch : current.isMainBranch;
    if (nextParentId && nextIsMainBranch) {
      return jsonResponse(
        { message: "A sub-branch cannot be designated as the main branch." },
        400,
      );
    }

    const nextCode =
      typeof body.code === "string" ? body.code.trim().toUpperCase() : current.code;

    const others = orgBranches.filter((b) => b.id !== branchId);
    if (others.some((b) => b.code.toUpperCase() === nextCode)) {
      return jsonResponse(
        { message: `A branch with code "${nextCode}" already exists for this church.` },
        409,
      );
    }

    const nextEmail =
      body.email !== undefined
        ? typeof body.email === "string"
          ? body.email.trim().toLowerCase()
          : ""
        : current.email;
    if (nextEmail && others.some((b) => b.email && b.email.trim().toLowerCase() === nextEmail)) {
      return jsonResponse(
        { message: `A branch with email "${nextEmail}" already exists for this church.` },
        409,
      );
    }

    const nextPhone =
      body.phone !== undefined
        ? typeof body.phone === "string"
          ? body.phone.trim()
          : ""
        : current.phone;
    if (nextPhone && others.some((b) => b.phone && b.phone.trim() === nextPhone)) {
      return jsonResponse(
        { message: `A branch with phone number "${nextPhone}" already exists for this church.` },
        409,
      );
    }

    const nextAddress =
      body.address !== undefined
        ? typeof body.address === "string"
          ? body.address.trim()
          : ""
        : current.address;

    const now = new Date().toISOString();
    const updated: BranchRecord = {
      ...current,
      name: typeof body.name === "string" ? body.name.trim() : current.name,
      code: nextCode,
      city: typeof body.city === "string" ? body.city.trim() : current.city,
      address: nextAddress,
      phone: nextPhone,
      email: nextEmail,
      isMainBranch: nextIsMainBranch,
      isActive: body.isActive !== undefined ? body.isActive : current.isActive,
      parentBranchId: nextParentId,
      parentBranchName: nextParentBranch ? nextParentBranch.name : null,
      childrenCount: currentEnriched.childrenCount || 0,
      updatedAt: now,
    };

    this.branches.set(branchId, updated);
    this.auditLogs.push({
      id: crypto.randomUUID(),
      timestamp: now,
      actorName: actor.name,
      actorRole: actor.role,
      tenantId: tenant.id,
      tenantName: tenant.name,
      action: "TENANT_BRANCH_UPDATED",
      details: { branchId: updated.id, code: updated.code, name: updated.name },
      ipAddress: "127.0.0.1",
      status: "SUCCESS",
    });

    return jsonResponse(updated, 200);
  }

  async handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method.toUpperCase();

    // 1. Auth sign-in
    if (method === "POST" && path === "/api/auth/sign-in/email") {
      const body = await req.json().catch(() => null);
      if (!isPlainObject(body)) {
        return jsonResponse({ message: "Invalid email or password" }, 401);
      }
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const actor = this.actorsByEmail.get(email);
      if (!actor || actor.password !== password) {
        return jsonResponse({ message: "Invalid email or password" }, 401);
      }

      const token = crypto.randomUUID();
      const reqSlug = req.headers.get("x-tenant-slug")?.trim().toLowerCase();
      let activeOrgId = actor.organizationId;
      if (reqSlug) {
        for (const t of this.tenants.values()) {
          if (t.slug.toLowerCase() === reqSlug) {
            if (actor.organizationId && actor.organizationId !== t.id) {
              return jsonResponse({ message: "Forbidden: cross-tenant login denied" }, 403);
            }
            activeOrgId = t.id;
            break;
          }
        }
      }

      this.sessions.set(token, {
        token,
        userId: actor.id,
        activeOrganizationId: activeOrgId,
        expiresAt: Date.now() + 3600_000,
      });

      return jsonResponse(
        { user: { id: actor.id, email: actor.email, name: actor.name, role: actor.role } },
        200,
        {
          "set-cookie": `better-auth.session_token=${token}; Path=/; HttpOnly`,
        },
      );
    }

    if (method === "GET" && path === "/api/auth/get-session") {
      const auth = this.parseSession(req);
      if (!auth) return jsonResponse(null, 200);
      return jsonResponse({
        session: {
          userId: auth.user.id,
          activeOrganizationId: auth.session.activeOrganizationId,
        },
        user: {
          id: auth.user.id,
          name: auth.user.name,
          email: auth.user.email,
          role: auth.user.role,
          organizationId: auth.user.organizationId,
        },
      });
    }

    // 2. Tenant-facing /api/v1/branches
    if (path === "/api/v1/branches") {
      const auth = this.parseSession(req);
      if (method === "GET") {
        const { tenant, error } = this.resolveTenant(req, auth?.session || null);
        if (error) return error;
        return jsonResponse(this.listOrgBranches(tenant!.id), 200);
      }

      if (method === "POST") {
        if (!auth) {
          return jsonResponse({ message: "Unauthorized: session required." }, 401);
        }
        const authError = this.authorizeChurchLeadership(auth.user, "add");
        if (authError) return authError;
        const { tenant, error } = this.resolveTenant(req, auth.session);
        if (error) return error;
        const body = await req.json().catch(() => null);
        return this.createBranchForOrg(tenant!, body, auth.user);
      }
    }

    const patchBranchMatch = path.match(/^\/api\/v1\/branches\/([^/]+)$/);
    if (patchBranchMatch && method === "PATCH") {
      const branchId = decodeURIComponent(patchBranchMatch[1]!);
      const auth = this.parseSession(req);
      if (!auth) {
        return jsonResponse({ message: "Unauthorized: session required." }, 401);
      }
      const authError = this.authorizeChurchLeadership(auth.user, "update");
      if (authError) return authError;
      const { tenant, error } = this.resolveTenant(req, auth.session);
      if (error) return error;
      const body = await req.json().catch(() => null);
      return this.updateBranchForOrg(tenant!, branchId, body, auth.user);
    }

    // 3. Admin console /api/v1/admin/tenants/:id...
    if (path.startsWith("/api/v1/admin")) {
      const auth = this.parseSession(req);
      if (!auth) {
        return jsonResponse({ message: "Unauthorized: super admin session required." }, 401);
      }
      if (!parseRoles(auth.user.role).some((r) => SUPER_ADMIN_ROLES.has(r))) {
        return jsonResponse({ message: "Forbidden: Super Admin access required." }, 403);
      }

      const tenantMatch = path.match(/^\/api\/v1\/admin\/tenants\/([^/]+)$/);
      if (tenantMatch) {
        const tenantId = decodeURIComponent(tenantMatch[1]!);
        const tenant = this.tenants.get(tenantId);
        if (!tenant) return jsonResponse({ message: `Tenant "${tenantId}" not found.` }, 404);
        if (method === "GET") {
          return jsonResponse(this.buildTenantDetail(tenant), 200);
        }
        if (method === "PATCH") {
          const body = await req.json().catch(() => null);
          if (!isPlainObject(body)) {
            return jsonResponse({ message: "Tenant update payload must be an object." }, 400);
          }
          if (body.branchLimitOverride !== undefined) {
            if (
              body.branchLimitOverride !== null &&
              (typeof body.branchLimitOverride !== "number" ||
                !Number.isFinite(body.branchLimitOverride))
            ) {
              return jsonResponse({ message: "branchLimitOverride must be a number or null." }, 400);
            }
            tenant.branchLimitOverride = body.branchLimitOverride;
          }
          if (body.name !== undefined) {
            if (typeof body.name !== "string" || !body.name.trim()) {
              return jsonResponse({ message: "Tenant name must be a non-empty string." }, 400);
            }
            tenant.name = body.name.trim();
          }
          return jsonResponse(this.buildTenantDetail(tenant), 200);
        }
      }

      const planMatch = path.match(/^\/api\/v1\/admin\/tenants\/([^/]+)\/plan$/);
      if (planMatch && method === "PATCH") {
        const tenantId = decodeURIComponent(planMatch[1]!);
        const tenant = this.tenants.get(tenantId);
        if (!tenant) return jsonResponse({ message: `Tenant "${tenantId}" not found.` }, 404);
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse({ message: "Plan update payload must be an object." }, 400);
        }
        const plan = (typeof body.plan === "string" ? body.plan.trim().toUpperCase() : "") as PlanTier;
        if (!["STARTER", "GROWTH", "ENTERPRISE"].includes(plan)) {
          return jsonResponse({ message: "Invalid subscription plan." }, 400);
        }
        tenant.subscriptionPlan = plan;
        return jsonResponse(this.buildTenantDetail(tenant), 200);
      }

      const adminBranchCreateMatch = path.match(/^\/api\/v1\/admin\/tenants\/([^/]+)\/branches$/);
      if (adminBranchCreateMatch && method === "POST") {
        const tenantId = decodeURIComponent(adminBranchCreateMatch[1]!);
        const tenant = this.tenants.get(tenantId);
        if (!tenant) return jsonResponse({ message: `Tenant "${tenantId}" not found.` }, 404);
        const body = await req.json().catch(() => null);
        return this.createBranchForOrg(tenant, body, auth.user);
      }

      const adminBranchPatchMatch = path.match(
        /^\/api\/v1\/admin\/tenants\/([^/]+)\/branches\/([^/]+)$/,
      );
      if (adminBranchPatchMatch && method === "PATCH") {
        const tenantId = decodeURIComponent(adminBranchPatchMatch[1]!);
        const branchId = decodeURIComponent(adminBranchPatchMatch[2]!);
        const tenant = this.tenants.get(tenantId);
        if (!tenant) return jsonResponse({ message: `Tenant "${tenantId}" not found.` }, 404);
        const body = await req.json().catch(() => null);
        return this.updateBranchForOrg(tenant, branchId, body, auth.user);
      }
    }

    // 4. Finance endpoints (/api/v1/finance/*)
    if (path.startsWith("/api/v1/finance/")) {
      const auth = this.parseSession(req);
      const { tenant, error } = this.resolveTenant(req, auth?.session || null);
      if (error) return error;

      const validateFinanceBranch = (branchCandidate?: string | null): { branchId: string | null; error?: Response } => {
        const trimmed = typeof branchCandidate === "string" ? branchCandidate.trim() : "";
        if (!trimmed || trimmed === "default-branch" || trimmed === "ALL" || trimmed === tenant!.id) {
          return { branchId: null };
        }
        if (!isUuidLike(trimmed)) {
          return {
            branchId: null,
            error: jsonResponse(
              { message: "Forbidden: cross-tenant branch recording rejected" },
              403,
            ),
          };
        }
        const targetBranch = this.branches.get(trimmed);
        if (!targetBranch || targetBranch.organizationId !== tenant!.id) {
          return {
            branchId: null,
            error: jsonResponse(
              { message: "Forbidden: cross-tenant branch recording rejected" },
              403,
            ),
          };
        }
        return { branchId: targetBranch.id };
      };

      if (method === "GET" && path === "/api/v1/finance/funds") {
        const orgFunds = Array.from(this.funds.values())
          .filter((f) => f.organizationId === tenant!.id)
          .map((f) => ({
            ...f,
            currentBalance: f.balance,
            budgetAmount: 0,
            type: "UNRESTRICTED",
            color: "#2563EB",
            netIncome: 0,
            netExpense: 0,
          }));
        return jsonResponse(orgFunds, 200);
      }

      if (method === "POST" && (path === "/api/v1/finance/offering" || path === "/api/v1/finance/expense")) {
        const isExpense = path.endsWith("/expense");
        const { branchId: effectiveBranchId, error: branchErr } = validateFinanceBranch(
          req.headers.get("x-branch-id"),
        );
        if (branchErr) return branchErr;

        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse({ message: "Finance payload must be an object." }, 400);
        }

        const numAmount = isExpense
          ? Number(body.amount)
          : Number(
              body.amount ??
                Number(body.cashAmount || 0) + Number(body.digitalAmount || 0),
            );
        if (!Number.isFinite(numAmount) || numAmount <= 0) {
          return jsonResponse({ message: "Amount must be greater than 0" }, 400);
        }
        if (!body.fundId || typeof body.fundId !== "string") {
          return jsonResponse({ message: "Field 'fundId' is required" }, 400);
        }
        const fund = this.funds.get(body.fundId);
        if (!fund || fund.organizationId !== tenant!.id) {
          return jsonResponse({ message: "Fund not found for current tenant" }, 400);
        }

        const explicitVoucherNo =
          typeof body.voucherNo === "string" ? body.voucherNo.trim() : "";
        const prefix = isExpense ? "VCH-EXP" : "VCH";
        const assignedVoucherNo =
          explicitVoucherNo ||
          `${prefix}-${Date.now().toString(36)}-${(++this.voucherSeq).toString(36)}-${crypto.randomUUID().slice(0, 6)}`;

        if (
          this.vouchers.some(
            (v) =>
              v.organizationId === tenant!.id && v.voucherNo === assignedVoucherNo,
          )
        ) {
          return jsonResponse(
            {
              message: `Voucher number "${assignedVoucherNo}" already exists for this organization.`,
            },
            409,
          );
        }

        const voucher: FinanceVoucherRecord = {
          id: crypto.randomUUID(),
          organizationId: tenant!.id,
          branchId: effectiveBranchId,
          voucherNo: assignedVoucherNo,
          fundId: fund.id,
          type: isExpense ? "EXPENSE" : "OFFERING",
          amount: numAmount,
          totalAmount: numAmount,
          date:
            typeof body.date === "string" && body.date.trim()
              ? body.date.trim()
              : new Date().toISOString().split("T")[0]!,
          description:
            typeof body.description === "string" && body.description.trim()
              ? body.description.trim()
              : isExpense
                ? "Expense entry"
                : "Offering entry",
        };
        this.vouchers.push(voucher);
        fund.balance += isExpense ? -numAmount : numAmount;
        return jsonResponse(voucher, 201);
      }

      if (method === "GET" && path === "/api/v1/finance/vouchers") {
        const queryOrgId = url.searchParams.get("organizationId");
        if (queryOrgId && queryOrgId !== tenant!.id) {
          return jsonResponse([], 200);
        }
        const queryBranchId = url.searchParams.get("branchId");
        const { branchId: branchScope, error: branchErr } =
          validateFinanceBranch(queryBranchId);
        if (branchErr) return branchErr;

        const list = this.vouchers.filter(
          (v) =>
            v.organizationId === tenant!.id &&
            (!branchScope || v.branchId === branchScope),
        );
        return jsonResponse(list, 200);
      }
    }

    // 5. Members endpoints (/api/v1/members)
    if (path === "/api/v1/members") {
      const auth = this.parseSession(req);
      const { tenant, error } = this.resolveTenant(req, auth?.session || null);
      if (error) return error;

      if (method === "GET") {
        const queryBranchId = url.searchParams.get("branchId") || req.headers.get("x-branch-id");
        const branchScope =
          queryBranchId && queryBranchId !== "ALL" && queryBranchId !== "default-branch"
            ? queryBranchId
            : null;
        const list = this.members.filter(
          (m) =>
            m.organizationId === tenant!.id &&
            (!branchScope || m.branchId === branchScope),
        );
        return jsonResponse(list, 200);
      }

      if (method === "POST") {
        const body = await req.json().catch(() => null);
        if (!isPlainObject(body)) {
          return jsonResponse({ message: "Member payload must be an object." }, 400);
        }
        if (
          typeof body.fullName !== "string" ||
          !body.fullName.trim() ||
          typeof body.phone !== "string" ||
          !body.phone.trim()
        ) {
          return jsonResponse(
            { message: "Full name and phone number are required for membership registration." },
            400,
          );
        }
        const emailErr = assertOptionalString(body.email, "email", true);
        if (emailErr) return emailErr;
        const branchErr = assertOptionalString(body.branchId, "branchId", true);
        if (branchErr) return branchErr;

        const normalizedPhone = body.phone.trim();
        if (
          this.members.some(
            (m) => m.organizationId === tenant!.id && m.phone === normalizedPhone,
          )
        ) {
          return jsonResponse(
            {
              message:
                "Member with this phone number is already registered in this church.",
            },
            409,
          );
        }

        const rawTargetBranch =
          typeof body.branchId === "string"
            ? body.branchId.trim()
            : body.branchId === null
              ? null
              : req.headers.get("x-branch-id")?.trim() || null;

        let resolvedBranchId: string | null = null;
        if (
          rawTargetBranch &&
          rawTargetBranch !== "default-branch" &&
          rawTargetBranch !== "ALL" &&
          rawTargetBranch !== tenant!.id
        ) {
          const b = this.branches.get(rawTargetBranch);
          if (!b || b.organizationId !== tenant!.id) {
            return jsonResponse({ message: "Forbidden: invalid branchId for tenant." }, 403);
          }
          resolvedBranchId = b.id;
        }
        const created: MemberRecord = {
          id: crypto.randomUUID(),
          organizationId: tenant!.id,
          branchId: resolvedBranchId,
          memberCode: `MEM-${String(this.members.length + 1).padStart(4, "0")}`,
          fullName: body.fullName.trim(),
          phone: normalizedPhone,
          email: typeof body.email === "string" && body.email.trim() ? body.email.trim() : null,
          membershipStatus:
            typeof body.membershipStatus === "string" ? body.membershipStatus : "ACTIVE",
        };
        this.members.push(created);
        return jsonResponse(created, 201);
      }
    }

    return jsonResponse({ message: `Route not found: ${method} ${path}` }, 404);
  }
}
