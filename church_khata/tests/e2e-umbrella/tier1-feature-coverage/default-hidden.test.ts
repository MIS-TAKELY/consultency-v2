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

describe("Tier 1: Feature Coverage — Feature 4: Default-Hidden Visibility Across Branches & Members", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T1-F4-01: Newly Registered Sub-Branch Defaults to Hidden in Umbrella Directory", async () => {
    // Branch A3 has default umbrellaVisibility: false
    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    // Branch A3 must NOT appear in the directory
    assertDirectoryExcludes(res.data, server.fixtures.branchA3.id);
  });

  it("T1-F4-02: Newly Registered Member Defaults to Hidden in Umbrella Directory", async () => {
    // Member A1_2 has default umbrellaVisibility: false
    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    // Member A1_2 must NOT appear in the directory
    assertDirectoryExcludes(res.data, server.fixtures.members.memberA1_2.id);
  });

  it("T1-F4-03: Branch Toggles Umbrella Visibility to True (Opt-In)", async () => {
    // 1. Opt-in Branch A3
    const optInRes = await client
      .withTenant(server.fixtures.branchA3.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { city: true },
      });
    assertStatus(optInRes, 200);
    expect(optInRes.data.umbrellaVisibility).toBe(true);

    // 2. Query directory as Head Church A -> Branch A3 must now appear
    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    assertDirectoryIncludes(dirRes.data, server.fixtures.branchA3.id);
  });

  it("T1-F4-04: Branch Toggles Umbrella Visibility Back to False (Opt-Out)", async () => {
    // 1. Opt-out Branch A3
    const optOutRes = await client
      .withTenant(server.fixtures.branchA3.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: false,
      });
    assertStatus(optOutRes, 200);
    expect(optOutRes.data.umbrellaVisibility).toBe(false);

    // 2. Query directory -> Branch A3 disappears immediately
    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    assertDirectoryExcludes(dirRes.data, server.fixtures.branchA3.id);
  });

  it("T1-F4-05: Member Toggles Umbrella Visibility to True (Opt-In)", async () => {
    // 1. Opt-in Member A1_2
    const optInRes = await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(server.fixtures.members.memberA1_2.id)
      .put("/api/v1/umbrella/visibility/member", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { churchRole: true },
      });
    assertStatus(optInRes, 200);
    expect(optInRes.data.umbrellaVisibility).toBe(true);

    // 2. Query directory -> Member A1_2 now appears
    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    assertDirectoryIncludes(dirRes.data, server.fixtures.members.memberA1_2.id);
  });

  it("T1-F4-06: Member Toggles Umbrella Visibility Back to False (Opt-Out)", async () => {
    // 1. Opt-out Member A1_2
    const optOutRes = await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(server.fixtures.members.memberA1_2.id)
      .put("/api/v1/umbrella/visibility/member", {
        umbrellaVisibility: false,
      });
    assertStatus(optOutRes, 200);
    expect(optOutRes.data.umbrellaVisibility).toBe(false);

    // 2. Query directory -> Member A1_2 disappears immediately
    const dirRes = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(dirRes, 200);
    assertDirectoryExcludes(dirRes.data, server.fixtures.members.memberA1_2.id);
  });
});
