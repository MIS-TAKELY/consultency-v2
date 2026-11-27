import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertDirectoryExcludes,
  assertDirectoryIncludes,
  assertStatus,
} from "../harness";

describe("Tier 1: Feature Coverage — Feature 1: Strict Tenant Isolation & Umbrella Boundaries", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T1-F1-01: Cross-Umbrella Directory Boundary Isolation", async () => {
    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    expect(res.data.umbrella).toBeDefined();
    expect(res.data.umbrella.headChurchId).toBe(server.fixtures.headA.id);

    // Branch A1 and A2 belong to Umbrella A and are opted in
    assertDirectoryIncludes(res.data, server.fixtures.branchA1.id);
    assertDirectoryIncludes(res.data, server.fixtures.branchA2.id);

    // Branch B1 belongs to Umbrella B and must NOT appear
    assertDirectoryExcludes(res.data, server.fixtures.branchB1.id);
    // Standalone Gamma must NOT appear
    assertDirectoryExcludes(res.data, server.fixtures.standaloneGamma.id);
  });

  it("T1-F1-02: Sub-Branch Querying Directory Sees Only Its Own Umbrella Group", async () => {
    const res = await client.withTenant(server.fixtures.branchA1.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    expect(res.data.umbrella).toBeDefined();
    expect(res.data.umbrella.headChurchId).toBe(server.fixtures.headA.id);
    expect(res.data.umbrella.headChurchName).toBe(server.fixtures.headA.name);

    // Contains siblings in Umbrella A
    assertDirectoryIncludes(res.data, server.fixtures.branchA2.id);

    // Never leaks foreign branches from Umbrella B
    assertDirectoryExcludes(res.data, server.fixtures.branchB1.id);
    assertDirectoryExcludes(res.data, server.fixtures.headB.id);
  });

  it("T1-F1-03: Independent Unlinked Sub-Branch Directory Isolation", async () => {
    const res = await client
      .withTenant(server.fixtures.standaloneGamma.id)
      .get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    // Standalone church has no umbrella head
    expect(res.data.umbrella).toBeNull();

    // Returns only itself
    expect(res.data.branches.length).toBe(1);
    expect(res.data.branches[0].id).toBe(server.fixtures.standaloneGamma.id);

    // No external branches or members are leaked
    assertDirectoryExcludes(res.data, server.fixtures.branchA1.id);
    assertDirectoryExcludes(res.data, server.fixtures.branchB1.id);
    assertDirectoryExcludes(res.data, server.fixtures.headA.id);
  });

  it("T1-F1-04: Cross-Tenant Member Directory Data Partitioning", async () => {
    const res = await client.withTenant(server.fixtures.branchA1.id).get("/api/v1/members");
    assertStatus(res, 200);
    expect(Array.isArray(res.data)).toBe(true);

    // Branch A1 has member A1_1
    const hasA1Member = res.data.some(
      (m: any) => m.id === server.fixtures.members.memberA1_1.id,
    );
    expect(hasA1Member).toBe(true);

    // Does NOT contain member from Branch B1
    const hasB1Member = res.data.some(
      (m: any) => m.id === server.fixtures.members.memberB1_1.id,
    );
    expect(hasB1Member).toBe(false);

    // All returned records strictly belong to Branch A1
    for (const mem of res.data) {
      expect(mem.organizationId).toBe(server.fixtures.branchA1.id);
    }
  });

  it("T1-F1-05: Reject Cross-Tenant Header Impersonation with Invalid UUID", async () => {
    const res = await client
      .withTenant("00000000-0000-0000-0000-000000000000")
      .get("/api/v1/umbrella/directory");

    expect([400, 401, 403, 404]).toContain(res.status);
    expect(res.data?.branches).toBeUndefined();
  });

  it("T1-F1-06: Umbrella Network Head Metadata and Tree Hierarchy Integrity", async () => {
    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/branches");
    assertStatus(res, 200);
    expect(Array.isArray(res.data)).toBe(true);
    expect(res.data.length).toBeGreaterThanOrEqual(2);

    for (const branch of res.data) {
      expect(branch.parentOrganizationId).toBe(server.fixtures.headA.id);
      expect(branch.parentOrganizationId).not.toBe(server.fixtures.headB.id);
    }
  });
});
