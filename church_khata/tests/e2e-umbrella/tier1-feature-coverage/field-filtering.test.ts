import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertFieldsExposed,
  assertFieldsMasked,
  assertStatus,
} from "../harness";

describe("Tier 1: Feature Coverage — Feature 5: Granular Field-Level Visibility Filtering", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T1-F5-01: Branch Opts In with Selective Fields (City Enabled, Phone & Email Disabled)", async () => {
    // Branch A1: city enabled, phone and email disabled
    await client
      .withTenant(server.fixtures.branchA1.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { city: true, phone: false, email: false },
      });

    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    const b = res.data.branches.find((br: any) => br.id === server.fixtures.branchA1.id);
    expect(b).toBeDefined();
    expect(b.name).toBe(server.fixtures.branchA1.name);
    assertFieldsExposed(b, ["city"]);
    assertFieldsMasked(b, ["phone", "email"]);
  });

  it("T1-F5-02: Branch Opts In with Email Only (City, Address, Phone Masked)", async () => {
    // Branch A1: email enabled only
    await client
      .withTenant(server.fixtures.branchA1.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { email: true },
      });

    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    const b = res.data.branches.find((br: any) => br.id === server.fixtures.branchA1.id);
    expect(b).toBeDefined();
    assertFieldsExposed(b, ["email"]);
    assertFieldsMasked(b, ["city", "address", "phone"]);
  });

  it("T1-F5-03: Member Opts In with Church Role Only (Phone, Email, Address Masked)", async () => {
    // Member A1_1: churchRole only
    await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(server.fixtures.members.memberA1_1.id)
      .put("/api/v1/umbrella/visibility/member", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { churchRole: true },
      });

    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    const m = res.data.members.find((mem: any) => mem.id === server.fixtures.members.memberA1_1.id);
    expect(m).toBeDefined();
    expect(m.fullName).toBe("David Thapa");
    assertFieldsExposed(m, ["churchRole"]);
    assertFieldsMasked(m, ["phone", "email", "address"]);
  });

  it("T1-F5-04: Member Opts In with Phone & Email (Address Masked)", async () => {
    await client
      .withTenant(server.fixtures.branchA1.id)
      .withMember(server.fixtures.members.memberA1_1.id)
      .put("/api/v1/umbrella/visibility/member", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: { phone: true, email: true, address: false },
      });

    // Query from Sister Branch A2
    const res = await client.withTenant(server.fixtures.branchA2.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    const m = res.data.members.find((mem: any) => mem.id === server.fixtures.members.memberA1_1.id);
    expect(m).toBeDefined();
    assertFieldsExposed(m, ["phone", "email"]);
    assertFieldsMasked(m, ["address"]);
  });

  it("T1-F5-05: Empty Visible Fields Map Exposes Only Baseline Identity", async () => {
    await client
      .withTenant(server.fixtures.branchA1.id)
      .put("/api/v1/umbrella/visibility/branch", {
        umbrellaVisibility: true,
        umbrellaVisibleFields: {},
      });

    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    const b = res.data.branches.find((br: any) => br.id === server.fixtures.branchA1.id);
    expect(b).toBeDefined();
    expect(b.id).toBe(server.fixtures.branchA1.id);
    expect(b.name).toBe(server.fixtures.branchA1.name);
    assertFieldsMasked(b, ["city", "address", "phone", "email"]);
  });

  it("T1-F5-06: Strict Leakage Prevention: Unselected Attributes Never Present in Payload", async () => {
    const res = await client.withTenant(server.fixtures.headA.id).get("/api/v1/umbrella/directory");
    assertStatus(res, 200);

    for (const mem of res.data.members) {
      // Sensitive internal DB fields must never exist in directory DTO
      expect(mem.baptismStatus).toBeUndefined();
      expect(mem.givingTotal).toBeUndefined();
      expect(mem.pastoralNotes).toBeUndefined();
    }
  });
});
