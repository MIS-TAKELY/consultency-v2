import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertStatus,
} from "../harness";

describe("Tier 2: Boundary & Corner Cases — Feature 1: Boundaries for Tenant Isolation & Hierarchy", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T2-F1-01: Header Injection & SQL Metacharacters in Tenant Header", async () => {
    const maliciousHeaders = ["' OR '1'='1' --", "admin' --", "'; DROP TABLE organization; --"];

    for (const injected of maliciousHeaders) {
      const res = await client.withTenant(injected).get("/api/v1/umbrella/directory");
      expect([400, 401, 403, 404]).toContain(res.status);
      expect(res.data?.branches).toBeUndefined();
    }
  });

  it("T2-F1-02: Missing x-tenant-id Header Behavior", async () => {
    // Calling directory with no tenant context header
    const res = await client.withoutHeaders(["x-tenant-id", "x-tenant-slug"]).get("/api/v1/umbrella/directory");
    expect([400, 401, 403]).toContain(res.status);
    expect(res.data?.branches).toBeUndefined();
  });

  it("T2-F1-03: Self-Referencing / Circular Umbrella Parent Association Rejected", async () => {
    // Sub-branch attempts to associate itself as its own parent
    const branchId = server.fixtures.branchA1.id;
    const res = await client
      .withTenant(branchId)
      .put(`/api/v1/umbrella/branches/${branchId}/association`, {
        parentOrganizationId: branchId,
      });

    expect([400, 422]).toContain(res.status);
  });

  it("T2-F1-04: Non-Existent Head Church Parent UUID in Association", async () => {
    const branchId = server.fixtures.branchA1.id;
    const nonExistentUuid = "11111111-2222-3333-4444-555555555555";

    const res = await client
      .withTenant(branchId)
      .put(`/api/v1/umbrella/branches/${branchId}/association`, {
        parentOrganizationId: nonExistentUuid,
      });

    expect([400, 404, 422]).toContain(res.status);
  });

  it("T2-F1-05: Case-Insensitive Slug vs Exact UUID in Header Resolution", async () => {
    // Upper case slug: GRACE-HEAD
    const resUpper = await client.withTenant("GRACE-HEAD").get("/api/v1/umbrella/directory");
    assertStatus(resUpper, 200);
    expect(resUpper.data.umbrella.headChurchId).toBe(server.fixtures.headA.id);

    // Mixed case slug: Grace-Head
    const resMixed = await client.withTenant("Grace-Head").get("/api/v1/umbrella/directory");
    assertStatus(resMixed, 200);
    expect(resMixed.data.umbrella.headChurchId).toBe(server.fixtures.headA.id);
  });

  it("T2-F1-06: Malformed Tenant Header with Whitespace and Control Characters", async () => {
    const malformedHeaders = ["   ", "   \t\n   ", "\x00\x01\x02"];

    for (const h of malformedHeaders) {
      const res = await client.withTenant(h).get("/api/v1/umbrella/directory");
      expect([400, 401, 403, 404]).toContain(res.status);
    }
  });
});
