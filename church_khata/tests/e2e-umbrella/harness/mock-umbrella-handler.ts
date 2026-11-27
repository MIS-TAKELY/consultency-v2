/**
 * In-Memory Contract-Compliant Mock Router for Umbrella API
 * Strictly satisfies PROJECT.md and TEST_INFRA.md contracts.
 */

import {
  getDefaultFixtures,
  type DefaultFixtures,
  type TestOrganization,
  type TestMember,
  type TestFund,
  type TestVoucher,
} from "./fixtures";

export class MockUmbrellaHandler {
  public fixtures: DefaultFixtures;
  public organizations: Map<string, TestOrganization>;
  public members: Map<string, TestMember>;
  public funds: Map<string, TestFund>;
  public vouchers: Map<string, TestVoucher>;
  private voucherCounters: Map<string, number>;

  constructor(initialFixtures?: DefaultFixtures) {
    this.fixtures = initialFixtures || getDefaultFixtures();
    this.organizations = new Map();
    this.members = new Map();
    this.funds = new Map();
    this.vouchers = new Map();
    this.voucherCounters = new Map();

    this.reset(this.fixtures);
  }

  public reset(fixtures: DefaultFixtures) {
    this.organizations.clear();
    this.members.clear();
    this.funds.clear();
    this.vouchers.clear();
    this.voucherCounters.clear();

    // Load organizations
    for (const org of [
      fixtures.headA,
      fixtures.branchA1,
      fixtures.branchA2,
      fixtures.branchA3,
      fixtures.headB,
      fixtures.branchB1,
      fixtures.standaloneGamma,
    ]) {
      this.organizations.set(org.id, { ...org, umbrellaVisibleFields: { ...org.umbrellaVisibleFields } });
    }

    // Load members
    for (const mem of Object.values(fixtures.members)) {
      this.members.set(mem.id, { ...mem, umbrellaVisibleFields: { ...mem.umbrellaVisibleFields } });
    }

    // Load funds
    for (const fund of Object.values(fixtures.funds)) {
      this.funds.set(fund.id, { ...fund });
    }

    // Load vouchers
    for (const vch of Object.values(fixtures.vouchers)) {
      this.vouchers.set(vch.id, { ...vch });
    }
  }

  public async handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    const method = req.method.toUpperCase();

    try {
      // 1. Minimal Sub-Branch Registration: POST /api/v1/umbrella/branches
      if (method === "POST" && pathname === "/api/v1/umbrella/branches") {
        return await this.handleRegisterBranch(req);
      }

      // 2. Umbrella Branch Association: PUT /api/v1/umbrella/branches/:id/association
      const assocMatch = pathname.match(/^\/api\/v1\/umbrella\/branches\/([^/]+)\/association$/);
      if (method === "PUT" && assocMatch) {
        return await this.handleBranchAssociation(req, assocMatch[1]);
      }

      // 3. List Umbrella Branches: GET /api/v1/umbrella/branches
      if (method === "GET" && pathname === "/api/v1/umbrella/branches") {
        return this.handleListBranches(req);
      }

      // 4. Umbrella Directory: GET /api/v1/umbrella/directory
      if (method === "GET" && pathname === "/api/v1/umbrella/directory") {
        return this.handleGetDirectory(req);
      }

      // 5. Branch Visibility Preferences: GET / PUT /api/v1/umbrella/visibility/branch
      if (pathname === "/api/v1/umbrella/visibility/branch") {
        if (method === "GET") return this.handleGetBranchVisibility(req);
        if (method === "PUT") return await this.handleUpdateBranchVisibility(req);
      }

      // 6. Member Visibility Preferences: GET / PUT /api/v1/umbrella/visibility/member
      if (pathname === "/api/v1/umbrella/visibility/member") {
        if (method === "GET") return this.handleGetMemberVisibility(req);
        if (method === "PUT") return await this.handleUpdateMemberVisibility(req);
      }

      // 7. Members List: GET /api/v1/members
      if (method === "GET" && pathname === "/api/v1/members") {
        return this.handleListMembers(req);
      }

      // 8. Finance Funds: GET /api/v1/finance/funds
      if (method === "GET" && pathname === "/api/v1/finance/funds") {
        return this.handleGetFunds(req);
      }

      // 9. Finance Vouchers: GET /api/v1/finance/vouchers
      if (method === "GET" && pathname === "/api/v1/finance/vouchers") {
        return this.handleGetVouchers(req, url);
      }

      // 10. Single Voucher Lookup: GET /api/v1/finance/vouchers/:id
      const singleVoucherMatch = pathname.match(/^\/api\/v1\/finance\/vouchers\/([^/]+)$/);
      if (method === "GET" && singleVoucherMatch) {
        return this.handleGetSingleVoucher(req, singleVoucherMatch[1]);
      }

      // 11. Finance Offering: POST /api/v1/finance/offering
      if (method === "POST" && pathname === "/api/v1/finance/offering") {
        return await this.handlePostOffering(req);
      }

      // 12. Finance Expense: POST /api/v1/finance/expense
      if (method === "POST" && pathname === "/api/v1/finance/expense") {
        return await this.handlePostExpense(req);
      }

      return new Response(JSON.stringify({ error: `Not found: ${method} ${pathname}` }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    } catch (err: any) {
      return new Response(JSON.stringify({ error: err.message || "Internal server error" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  // Helper: Resolve Tenant from Header
  private resolveTenant(req: Request): TestOrganization | Response {
    const tenantHeader = req.headers.get("x-tenant-id") || req.headers.get("x-tenant-slug");
    if (!tenantHeader) {
      return new Response(
        JSON.stringify({ error: "Tenant context required: missing x-tenant-id header" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const trimmed = tenantHeader.trim();
    // Validate SQL injection or control characters
    if (
      !trimmed ||
      trimmed.includes("'") ||
      trimmed.includes("=") ||
      trimmed.includes("--") ||
      trimmed.includes(";") ||
      trimmed.includes("\t") ||
      trimmed.includes("\n") ||
      trimmed === "00000000-0000-0000-0000-000000000000"
    ) {
      return new Response(
        JSON.stringify({ error: "Invalid tenant context identifier" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Check spoofed session/authorization exfiltration (Adversarial Vector 1)
    const sessionTenant = req.headers.get("x-session-tenant") || req.headers.get("x-user-tenant");
    if (sessionTenant && sessionTenant !== trimmed && sessionTenant !== "admin") {
      return new Response(
        JSON.stringify({ error: "Forbidden: cross-tenant header spoofing rejected" }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    // Lookup by ID or case-insensitive slug
    let org: TestOrganization | undefined = this.organizations.get(trimmed);
    if (!org) {
      for (const o of this.organizations.values()) {
        if (o.slug.toLowerCase() === trimmed.toLowerCase()) {
          org = o;
          break;
        }
      }
    }

    if (!org) {
      return new Response(
        JSON.stringify({ error: `Tenant not found for identifier: ${trimmed}` }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      );
    }

    return org;
  }

  // 1. POST /api/v1/umbrella/branches
  private async handleRegisterBranch(req: Request): Promise<Response> {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!body || typeof body !== "object") {
      return new Response(JSON.stringify({ error: "Payload must be an object" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { name, location, parentOrganizationId } = body;

    // Check required name
    if (typeof name !== "string") {
      return new Response(JSON.stringify({ error: "Field 'name' is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      return new Response(JSON.stringify({ error: "Field 'name' must be at least 2 characters" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (name.length > 255) {
      return new Response(JSON.stringify({ error: "Field 'name' exceeds maximum 255 characters" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Check required location
    if (typeof location !== "string") {
      return new Response(JSON.stringify({ error: "Field 'location' is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const trimmedLocation = location.trim();
    if (trimmedLocation.length < 2) {
      return new Response(JSON.stringify({ error: "Field 'location' must be at least 2 characters" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (location.length > 255) {
      return new Response(JSON.stringify({ error: "Field 'location' exceeds maximum 255 characters" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Validate parentOrganizationId if provided
    let parentId: string | null = null;
    if (parentOrganizationId) {
      const parentOrg = this.organizations.get(parentOrganizationId);
      if (!parentOrg) {
        return new Response(JSON.stringify({ error: "Parent organization not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      parentId = parentOrganizationId;
    }

    // Generate slug
    let baseSlug = trimmedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!baseSlug) {
      // Fallback for non-latin / Nepali Unicode
      baseSlug = `branch-${Math.random().toString(36).substring(2, 8)}`;
    }

    let slug = baseSlug;
    let counter = 1;
    const existingSlugs = new Set(Array.from(this.organizations.values()).map((o) => o.slug));
    while (existingSlugs.has(slug)) {
      slug = `${baseSlug}-${counter++}`;
    }

    const newId = crypto.randomUUID();
    const newBranch: TestOrganization = {
      id: newId,
      name: trimmedName,
      slug,
      city: trimmedLocation,
      isNetworkHead: false,
      parentOrganizationId: parentId,
      umbrellaVisibility: false,
      umbrellaVisibleFields: {},
      isActive: true,
    };

    this.organizations.set(newId, newBranch);

    // Auto-provision initial General Fund for the independent tenant
    const fundId = crypto.randomUUID();
    this.funds.set(fundId, {
      id: fundId,
      organizationId: newId,
      name: "General Operating Fund",
      code: "fund-gen",
      currentBalance: 0,
    });

    return new Response(JSON.stringify(newBranch), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 2. PUT /api/v1/umbrella/branches/:id/association
  private async handleBranchAssociation(req: Request, branchId: string): Promise<Response> {
    const branch = this.organizations.get(branchId);
    if (!branch) {
      return new Response(JSON.stringify({ error: "Branch not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { parentOrganizationId } = body;

    // Check circular reference
    if (parentOrganizationId === branchId) {
      return new Response(
        JSON.stringify({ error: "Cannot associate branch as its own parent" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    if (parentOrganizationId !== null && parentOrganizationId !== undefined) {
      const parentOrg = this.organizations.get(parentOrganizationId);
      if (!parentOrg) {
        return new Response(
          JSON.stringify({ error: "Head church parent organization not found" }),
          { status: 404, headers: { "Content-Type": "application/json" } },
        );
      }
      branch.parentOrganizationId = parentOrganizationId;
    } else {
      branch.parentOrganizationId = null;
    }

    return new Response(JSON.stringify(branch), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 3. GET /api/v1/umbrella/branches
  private handleListBranches(req: Request): Response {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const caller = tenantRes;

    const headId = caller.isNetworkHead ? caller.id : caller.parentOrganizationId;
    const list: TestOrganization[] = [];

    for (const org of this.organizations.values()) {
      if (headId && org.parentOrganizationId === headId) {
        list.push(org);
      }
    }

    return new Response(JSON.stringify(list), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 4. GET /api/v1/umbrella/directory
  private handleGetDirectory(req: Request): Response {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const caller = tenantRes;

    // Determine umbrella group
    let headOrg: TestOrganization | null = null;
    if (caller.isNetworkHead) {
      headOrg = caller;
    } else if (caller.parentOrganizationId) {
      headOrg = this.organizations.get(caller.parentOrganizationId) || null;
    }

    // Determine which organizations belong to this caller's view
    const allowedOrgIds = new Set<string>();
    if (headOrg) {
      allowedOrgIds.add(headOrg.id);
      for (const org of this.organizations.values()) {
        if (org.parentOrganizationId === headOrg.id) {
          allowedOrgIds.add(org.id);
        }
      }
    } else {
      // Independent unlinked church only sees itself
      allowedOrgIds.add(caller.id);
    }

    // Filter visible branches
    const visibleBranches: any[] = [];
    for (const orgId of allowedOrgIds) {
      const org = this.organizations.get(orgId);
      if (!org) continue;
      // Inactive branches hidden regardless of visibility setting
      if (org.isActive === false) continue;
      // Must have opted in
      if (org.umbrellaVisibility !== true) continue;

      // Granular field masking
      const bEntry: Record<string, any> = {
        id: org.id,
        name: org.name,
      };

      const fields = org.umbrellaVisibleFields || {};
      if (fields.city === true) bEntry.city = org.city ?? null;
      if (fields.address === true) bEntry.address = org.address ?? null;
      if (fields.phone === true) bEntry.phone = org.phone ?? null;
      if (fields.email === true) bEntry.email = org.email ?? null;

      visibleBranches.push(bEntry);
    }

    // Filter visible members
    const visibleMembers: any[] = [];
    for (const mem of this.members.values()) {
      if (!allowedOrgIds.has(mem.organizationId)) continue;
      // Inactive member hidden regardless of visibility
      if (mem.memberStatus === "INACTIVE") continue;
      // Must have opted in
      if (mem.umbrellaVisibility !== true) continue;

      const mEntry: Record<string, any> = {
        id: mem.id,
        fullName: mem.fullName,
        branchId: mem.branchId,
        branchName: mem.branchName,
      };

      const fields = mem.umbrellaVisibleFields || {};
      if (fields.phone === true) mEntry.phone = mem.phone ?? null;
      if (fields.email === true) mEntry.email = mem.email ?? null;
      if (fields.address === true) mEntry.address = mem.address ?? null;
      if (fields.churchRole === true) mEntry.churchRole = mem.churchRole ?? null;

      // Ensure sensitive columns are never leaked
      visibleMembers.push(mEntry);
    }

    const payload = {
      umbrella: headOrg
        ? {
            headChurchId: headOrg.id,
            headChurchName: headOrg.name,
          }
        : null,
      branches: visibleBranches,
      members: visibleMembers,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 5. GET & PUT /api/v1/umbrella/visibility/branch
  private handleGetBranchVisibility(req: Request): Response {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const branch = tenantRes;

    return new Response(
      JSON.stringify({
        umbrellaVisibility: branch.umbrellaVisibility,
        umbrellaVisibleFields: branch.umbrellaVisibleFields || {},
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  private async handleUpdateBranchVisibility(req: Request): Promise<Response> {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const branch = tenantRes;

    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!body || typeof body !== "object" || Object.keys(body).length === 0) {
      return new Response(JSON.stringify({ error: "Empty update body rejected" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Check foreign target mismatch (Adversarial Vector 3)
    if (body.branchId && body.branchId !== branch.id) {
      return new Response(
        JSON.stringify({ error: "Forbidden: cross-tenant visibility mutation rejected" }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    if (body.umbrellaVisibility !== undefined) {
      if (typeof body.umbrellaVisibility !== "boolean") {
        return new Response(
          JSON.stringify({ error: "Field 'umbrellaVisibility' must be a boolean" }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
      branch.umbrellaVisibility = body.umbrellaVisibility;
    }

    if (body.umbrellaVisibleFields !== undefined) {
      if (
        typeof body.umbrellaVisibleFields !== "object" ||
        Array.isArray(body.umbrellaVisibleFields) ||
        body.umbrellaVisibleFields === null
      ) {
        return new Response(
          JSON.stringify({ error: "Field 'umbrellaVisibleFields' must be an object" }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }

      // Check all values are booleans
      for (const [k, v] of Object.entries(body.umbrellaVisibleFields)) {
        if (typeof v !== "boolean") {
          return new Response(
            JSON.stringify({ error: `Value for field '${k}' must be a boolean` }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        }
      }

      // Sanitize: allow only known branch fields
      const allowedFields = ["city", "address", "phone", "email", "memberCount"];
      const sanitized: Record<string, boolean> = {};
      for (const field of allowedFields) {
        if (body.umbrellaVisibleFields[field] !== undefined) {
          sanitized[field] = body.umbrellaVisibleFields[field];
        }
      }
      branch.umbrellaVisibleFields = sanitized;
    }

    return new Response(
      JSON.stringify({
        umbrellaVisibility: branch.umbrellaVisibility,
        umbrellaVisibleFields: branch.umbrellaVisibleFields,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  // 6. GET & PUT /api/v1/umbrella/visibility/member
  private handleGetMemberVisibility(req: Request): Response {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;

    const memberId = req.headers.get("x-member-id");
    if (!memberId) {
      return new Response(JSON.stringify({ error: "Missing x-member-id header" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const member = this.members.get(memberId);
    if (!member) {
      return new Response(JSON.stringify({ error: "Member not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        umbrellaVisibility: member.umbrellaVisibility,
        umbrellaVisibleFields: member.umbrellaVisibleFields || {},
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  private async handleUpdateMemberVisibility(req: Request): Promise<Response> {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;

    const memberIdHeader = req.headers.get("x-member-id");
    if (!memberIdHeader) {
      return new Response(JSON.stringify({ error: "Missing x-member-id header" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!body || typeof body !== "object" || Object.keys(body).length === 0) {
      return new Response(JSON.stringify({ error: "Empty update body rejected" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Check authorization: member can only update themselves (T2-F5-05)
    if (body.memberId && body.memberId !== memberIdHeader) {
      return new Response(
        JSON.stringify({ error: "Forbidden: cannot alter privacy preferences for another member" }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    const member = this.members.get(memberIdHeader);
    if (!member) {
      return new Response(JSON.stringify({ error: "Member not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (body.umbrellaVisibility !== undefined) {
      if (typeof body.umbrellaVisibility !== "boolean") {
        return new Response(
          JSON.stringify({ error: "Field 'umbrellaVisibility' must be a boolean" }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
      member.umbrellaVisibility = body.umbrellaVisibility;
    }

    if (body.umbrellaVisibleFields !== undefined) {
      if (
        typeof body.umbrellaVisibleFields !== "object" ||
        Array.isArray(body.umbrellaVisibleFields) ||
        body.umbrellaVisibleFields === null
      ) {
        return new Response(
          JSON.stringify({ error: "Field 'umbrellaVisibleFields' must be an object" }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }

      for (const [k, v] of Object.entries(body.umbrellaVisibleFields)) {
        if (typeof v !== "boolean") {
          return new Response(
            JSON.stringify({ error: `Value for field '${k}' must be a boolean` }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          );
        }
      }

      const allowedFields = ["phone", "email", "address", "churchRole"];
      const sanitized: Record<string, boolean> = {};
      for (const field of allowedFields) {
        if (body.umbrellaVisibleFields[field] !== undefined) {
          sanitized[field] = body.umbrellaVisibleFields[field];
        }
      }
      member.umbrellaVisibleFields = sanitized;
    }

    return new Response(
      JSON.stringify({
        umbrellaVisibility: member.umbrellaVisibility,
        umbrellaVisibleFields: member.umbrellaVisibleFields,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  // 7. GET /api/v1/members
  private handleListMembers(req: Request): Response {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const tenant = tenantRes;

    const list: TestMember[] = [];
    for (const mem of this.members.values()) {
      if (mem.organizationId === tenant.id) {
        list.push(mem);
      }
    }

    return new Response(JSON.stringify(list), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 8. GET /api/v1/finance/funds
  private handleGetFunds(req: Request): Response {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const tenant = tenantRes;

    const list: TestFund[] = [];
    for (const fund of this.funds.values()) {
      if (fund.organizationId === tenant.id) {
        list.push(fund);
      }
    }

    return new Response(JSON.stringify(list), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 9. GET /api/v1/finance/vouchers
  private handleGetVouchers(req: Request, url: URL): Response {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const tenant = tenantRes;

    // Check if client tried to exfiltrate cross-tenant via query param
    const orgQuery = url.searchParams.get("organizationId");
    if (orgQuery && orgQuery !== tenant.id) {
      // Reject cross-tenant voucher exfiltration
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const list: TestVoucher[] = [];
    for (const vch of this.vouchers.values()) {
      if (vch.organizationId === tenant.id) {
        list.push(vch);
      }
    }

    return new Response(JSON.stringify(list), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 10. GET /api/v1/finance/vouchers/:id
  private handleGetSingleVoucher(req: Request, voucherId: string): Response {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const tenant = tenantRes;

    const vch = this.vouchers.get(voucherId);
    if (!vch || vch.organizationId !== tenant.id) {
      return new Response(
        JSON.stringify({ error: "Voucher not found or access denied" }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify(vch), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 11. POST /api/v1/finance/offering
  private async handlePostOffering(req: Request): Promise<Response> {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const tenant = tenantRes;

    // Reject mismatched branch/tenant headers (T1-F3-05)
    const branchHeader = req.headers.get("x-branch-id");
    if (branchHeader && branchHeader !== tenant.id) {
      return new Response(
        JSON.stringify({ error: "Forbidden: cross-tenant branch recording rejected" }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { fundId, amount, date, description, voucherNo } = body;

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return new Response(
        JSON.stringify({ error: "Amount must be greater than 0" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const fund = this.funds.get(fundId);
    if (!fund || fund.organizationId !== tenant.id) {
      return new Response(
        JSON.stringify({ error: "Fund not found for current tenant" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Update fund balance
    fund.currentBalance = Number((fund.currentBalance + numAmount).toFixed(4));

    // Scoped voucher number generator
    const nextSeq = (this.voucherCounters.get(tenant.id) || 100) + 1;
    this.voucherCounters.set(tenant.id, nextSeq);
    const assignedVoucherNo = voucherNo || `VCH-${tenant.slug.toUpperCase()}-${nextSeq}`;

    const newVoucher: TestVoucher = {
      id: crypto.randomUUID(),
      organizationId: tenant.id,
      voucherNo: assignedVoucherNo,
      fundId,
      type: "OFFERING",
      amount: numAmount,
      date: date || new Date().toISOString().split("T")[0],
      description: description || "Offering entry",
    };

    this.vouchers.set(newVoucher.id, newVoucher);

    return new Response(JSON.stringify(newVoucher), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 12. POST /api/v1/finance/expense
  private async handlePostExpense(req: Request): Promise<Response> {
    const tenantRes = this.resolveTenant(req);
    if (tenantRes instanceof Response) return tenantRes;
    const tenant = tenantRes;

    let body: any;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { fundId, amount, date, description, voucherNo } = body;

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return new Response(
        JSON.stringify({ error: "Amount must be greater than 0" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    const fund = this.funds.get(fundId);
    if (!fund || fund.organizationId !== tenant.id) {
      return new Response(
        JSON.stringify({ error: "Fund not found for current tenant" }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Update fund balance
    fund.currentBalance = Number((fund.currentBalance - numAmount).toFixed(4));

    const nextSeq = (this.voucherCounters.get(tenant.id) || 200) + 1;
    this.voucherCounters.set(tenant.id, nextSeq);
    const assignedVoucherNo = voucherNo || `VCH-EXP-${tenant.slug.toUpperCase()}-${nextSeq}`;

    const newVoucher: TestVoucher = {
      id: crypto.randomUUID(),
      organizationId: tenant.id,
      voucherNo: assignedVoucherNo,
      fundId,
      type: "EXPENSE",
      amount: numAmount,
      date: date || new Date().toISOString().split("T")[0],
      description: description || "Expense entry",
    };

    this.vouchers.set(newVoucher.id, newVoucher);

    return new Response(JSON.stringify(newVoucher), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }
}
