import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertDirectoryStructure,
  assertFieldsMasked,
  assertStatus,
} from "../harness";

describe("Tier 2: Boundary & Corner Cases — Feature 5: Boundaries for Granular Field Filtering", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T2-F5-01: Malformed / Extra Attributes in umbrellaVisibleFields Sanitized", async () => {
    const updateRes = await client
      .withTenant(server.fixtures.branchA1.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: {
          city: true,
          hackSecretKey: true,
          databasePassword: true,
        },
      });
    assertStatus(updateRes, 200);

    // Verify unknown keys are stripped from visibility map
    expect(updateRes.data.umbrellaVisibleFields.hackSecretKey).toBeUndefined();
    expect(updateRes.data.umbrellaVisibleFields.databasePassword).toBeUndefined();

    // Verify directory query does not expose unknown keys
    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    const b = dirRes.data.branches.find((br: any) => br.id === server.fixtures.branchA1.id);
    expect(b.hackSecretKey).toBeUndefined();
    expect(b.databasePassword).toBeUndefined();
  });

  it("T2-F5-02: Visible Field Set to True but Underlying Database Value is Null", async () => {
    // If a branch opts in with email: true, but underlying email is null
    const branchId = server.fixtures.branchA3.id;
    if (server.handler?.organizations?.has(branchId)) {
      server.handler.organizations.get(branchId)!.email = undefined;
    }

    await client.withTenant(branchId).put("/api/v1/umbrella/visibility/branch", {
      umbrellaVisibility: true,
      umbrellaVisibleFields: { email: true },
    });

    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    const b = dirRes.data.branches.find((br: any) => br.id === branchId);
    expect(b).toBeDefined();
    // Null or omitted email handled gracefully
    expect(b.email === null || b.email === undefined).toBe(true);
  });

  it("T2-F5-03: Explicit Boolean False in Field Selection Map", async () => {
    await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(server.fixtures.members.memberA1_1.id)
      .put("/api/v1/umbrella/visibility/member", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: {
          phone: false,
          email: false,
          churchRole: true,
        },
      });

    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);

    const m = dirRes.data.members.find((mem: any) => mem.id === server.fixtures.members.memberA1_1.id);
    expect(m).toBeDefined();
    expect(m.churchRole).toBe("Worship Leader");
    assertFieldsMasked(m, ["phone", "email"]);
  });

  it("T2-F5-04: Non-Boolean Values inside umbrellaVisibleFields Map", async () => {
    const res = await client
      .withTenant(server.fixtures.branchA1.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: {
          city: "always",
          phone: 1,
        },
      });
    expect(res.status).toBe(400);
  });

  it("T2-F5-05: Member Granular Visibility Toggled for Another Member (Authorization Check)", async () => {
    // Member 1 attempts to update Member 2's visibility preferences
    const res = await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(server.fixtures.members.memberA1_1.id)
      .put("/api/v1/umbrella/visibility/member", {
        memberId: server.fixtures.members.memberA1_2.id,
        umbrellaVisibility: true,
      });

    expect([401, 403]).toContain(res.status);
  });

  it("T2-F5-06: Granular Field Masking Preserves Safe Baseline Schema Structure", async () => {
    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    // Validates baseline schema invariance and absence of leaked private columns
    assertDirectoryStructure(res.data);
  });
});
