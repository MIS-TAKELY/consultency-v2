import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertDirectoryExcludes,
  assertStatus,
} from "../harness";

describe("Tier 2: Boundary & Corner Cases — Feature 4: Boundaries for Visibility Controls", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T2-F4-01: Rapid Repeated Visibility Toggling (Idempotency and Consistency)", async () => {
    const branchId = server.fixtures.branchA3.id;

    // Sequence of rapid toggles ending in false
    await client.withTenant(branchId).put("/api/v1/umbrella/visibility/branch", { umbrellaVisibility: true });
    await client.withTenant(branchId).put("/api/v1/umbrella/visibility/branch", { umbrellaVisibility: false });
    await client.withTenant(branchId).put("/api/v1/umbrella/visibility/branch", { umbrellaVisibility: true });
    const finalToggle = await client
      .withTenant(branchId)
      .put("/api/v1/umbrella/visibility/branch", { umbrellaVisibility: false });
    assertStatus(finalToggle, 200);

    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    assertDirectoryExcludes(dirRes.data, branchId);
  });

  it("T2-F4-02: Inactive Branch Hidden Regardless of Visibility Setting", async () => {
    // Register a new branch, opt in, but mark inactive
    const regRes = await client.post("/api/v1/umbrella/branches", {
      name: "Inactive Test Branch",
      location: "Pokhara",
      parentOrganizationId: server.fixtures.headA.id,
    });
    assertStatus(regRes, 201);
    const branchId = regRes.data.id;

    // Opt into visibility
    await client.withTenant(branchId).put("/api/v1/umbrella/visibility/branch", {
      umbrellaVisibility: true,
      umbrellaVisibleFields: { city: true },
    });

    // Simulate branch deactivation in mock handler
    if ((server as any).handler?.organizations?.has(branchId)) {
      (server as any).handler.organizations.get(branchId).isActive = false;
    }

    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    assertDirectoryExcludes(dirRes.data, branchId);
  });

  it("T2-F4-03: Inactive Member Hidden Regardless of Visibility Setting", async () => {
    // If a member has memberStatus INACTIVE, they must not appear even if umbrellaVisibility is true
    const memberId = server.fixtures.members.memberA1_1.id;

    // Simulate setting memberStatus to INACTIVE
    if ((server as any).handler?.members?.has(memberId)) {
      (server as any).handler.members.get(memberId).memberStatus = "INACTIVE";
    }

    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    assertDirectoryExcludes(dirRes.data, memberId);

    // Reset status back
    if ((server as any).handler?.members?.has(memberId)) {
      (server as any).handler.members.get(memberId).memberStatus = "ACTIVE";
    }
  });

  it("T2-F4-04: Visibility Toggling Rejects Non-Boolean Values", async () => {
    const res = await client
      .withTenant(server.fixtures.branchA1.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: "yes",
      });
    expect(res.status).toBe(400);
  });

  it("T2-F4-05: Unlinked Branch Toggles Visibility True: Does Not Pollute Other Umbrellas", async () => {
    // Standalone Gamma church has umbrellaVisibility: true
    const dirHeadA = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirHeadA, 200);
    assertDirectoryExcludes(dirHeadA.data, server.fixtures.standaloneGamma.id);

    const dirHeadB = await client.withTenant(server.fixtures.headB.id).get("/api/v1/umbrella/directory");
    assertStatus(dirHeadB, 200);
    assertDirectoryExcludes(dirHeadB.data, server.fixtures.standaloneGamma.id);
  });

  it("T2-F4-06: Visibility Update with Empty Body", async () => {
    const res = await client
      .withTenant(server.fixtures.branchA1.id)
      .put("/api/v1/umbrella/visibility/branch", {});
    expect(res.status).toBe(400);
  });
});
