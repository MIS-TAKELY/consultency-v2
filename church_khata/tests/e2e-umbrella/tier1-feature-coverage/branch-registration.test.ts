import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertStatus,
} from "../harness";

describe("Tier 1: Feature Coverage — Feature 2: Independent Sub-Branch Registration", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T1-F2-01: Register Sub-Branch with Minimal Required Fields (Name & Location Only)", async () => {
    const payload = {
      name: "Pokhara Lakeside Fellowship",
      location: "Pokhara, Kaski",
    };

    const res = await client.post("/api/v1/umbrella/branches", payload);
    assertStatus(res, 201);

    expect(typeof res.data.id).toBe("string");
    expect(res.data.name).toBe("Pokhara Lakeside Fellowship");
    expect(res.data.city).toContain("Pokhara");
    expect(typeof res.data.slug).toBe("string");
    expect(res.data.slug.length).toBeGreaterThan(0);
    expect(res.data.parentOrganizationId).toBeNull();
    // Default hidden privacy
    expect(res.data.umbrellaVisibility).toBe(false);
    expect(res.data.umbrellaVisibleFields).toEqual({});
  });

  it("T1-F2-02: Register Sub-Branch with Optional Parent Head Church Link", async () => {
    const payload = {
      name: "Grace Itahari Branch",
      location: "Itahari, Sunsari",
      parentOrganizationId: server.fixtures.headA.id,
    };

    const res = await client.post("/api/v1/umbrella/branches", payload);
    assertStatus(res, 201);

    expect(res.data.name).toBe("Grace Itahari Branch");
    expect(res.data.parentOrganizationId).toBe(server.fixtures.headA.id);
    expect(res.data.umbrellaVisibility).toBe(false);
  });

  it("T1-F2-03: Verify Independent Tenant Provisioning (Separate Database Identity)", async () => {
    // 1. Register a new branch
    const regRes = await client.post("/api/v1/umbrella/branches", {
      name: "Butwal Grace Fellowship",
      location: "Butwal, Rupandehi",
    });
    assertStatus(regRes, 201);
    const newBranchId = regRes.data.id;

    // 2. Immediately query finance funds as independent tenant
    const fundsRes = await client.withTenant(newBranchId).get("/api/v1/finance/funds");
    assertStatus(fundsRes, 200);
    expect(Array.isArray(fundsRes.data)).toBe(true);
    expect(fundsRes.data.length).toBeGreaterThanOrEqual(1);
    expect(fundsRes.data[0].organizationId).toBe(newBranchId);
  });

  it("T1-F2-04: Sub-Branch Registration Generates Collision-Free Slugs", async () => {
    // Register first branch
    const res1 = await client.post("/api/v1/umbrella/branches", {
      name: "Bethel Church Unique",
      location: "Chitwan",
    });
    assertStatus(res1, 201);

    // Register second branch with exact same name
    const res2 = await client.post("/api/v1/umbrella/branches", {
      name: "Bethel Church Unique",
      location: "Hetauda",
    });
    assertStatus(res2, 201);

    expect(res1.data.id).not.toBe(res2.data.id);
    expect(res1.data.slug).not.toBe(res2.data.slug);
  });

  it("T1-F2-05: Sub-Branch Registered Independently Can Later Associate with Head Church", async () => {
    // 1. Register independent branch
    const regRes = await client.post("/api/v1/umbrella/branches", {
      name: "Dharan Independent Assembly",
      location: "Dharan, Sunsari",
    });
    assertStatus(regRes, 201);
    const branchId = regRes.data.id;
    expect(regRes.data.parentOrganizationId).toBeNull();

    // 2. Associate with Head Church A
    const assocRes = await client
      .withTenant(branchId)
      .put(`/api/v1/umbrella/branches/${branchId}/association`, {
        parentOrganizationId: server.fixtures.headA.id,
      });
    assertStatus(assocRes, 200);
    expect(assocRes.data.parentOrganizationId).toBe(server.fixtures.headA.id);
  });

  it("T1-F2-06: Sub-Branch Can Unlink from Head Church to Become Independent", async () => {
    // 1. Register branch linked to Head A
    const regRes = await client.post("/api/v1/umbrella/branches", {
      name: "Biratnagar Branch",
      location: "Biratnagar, Morang",
      parentOrganizationId: server.fixtures.headA.id,
    });
    assertStatus(regRes, 201);
    const branchId = regRes.data.id;

    // 2. Unlink by setting parentOrganizationId to null
    const unlinkRes = await client
      .withTenant(branchId)
      .put(`/api/v1/umbrella/branches/${branchId}/association`, {
        parentOrganizationId: null,
      });
    assertStatus(unlinkRes, 200);
    expect(unlinkRes.data.parentOrganizationId).toBeNull();
  });
});
