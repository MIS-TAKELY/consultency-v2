import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import {
  startTestServer,
  createTestClient,
  type E2ETestServer,
  type E2EHttpClient,
  assertStatus,
} from "../harness";

describe("Tier 2: Boundary & Corner Cases — Feature 2: Boundaries for Sub-Branch Registration", () => {
  let server: E2ETestServer;
  let client: E2EHttpClient;

  beforeAll(async () => {
    server = await startTestServer();
    client = createTestClient(server.baseUrl);
  });

  afterAll(async () => {
    await server.stop();
  });

  it("T2-F2-01: Minimal 2-Character Name and Location Boundary", async () => {
    const res = await client.post("/api/v1/umbrella/branches", {
      name: "St",
      location: "Kt",
    });
    assertStatus(res, 201);
    expect(res.data.name).toBe("St");
    expect(res.data.city).toBe("Kt");
    expect(typeof res.data.id).toBe("string");
  });

  it("T2-F2-02: Reject Sub-Branch Registration with 1-Character Name (< Min Length)", async () => {
    const res = await client.post("/api/v1/umbrella/branches", {
      name: "A",
      location: "Pokhara",
    });
    expect(res.status).toBe(400);
  });

  it("T2-F2-03: Sub-Branch Registration with Leading & Trailing Whitespace", async () => {
    const res = await client.post("/api/v1/umbrella/branches", {
      name: "   Himalayan Church   ",
      location: "   Lalitpur   ",
    });
    assertStatus(res, 201);
    expect(res.data.name).toBe("Himalayan Church");
    expect(res.data.city).toBe("Lalitpur");
    expect(res.data.slug).toContain("himalayan-church");
  });

  it("T2-F2-04: Unicode / Nepali Script in Sub-Branch Registration", async () => {
    const res = await client.post("/api/v1/umbrella/branches", {
      name: "अनुग्रह मण्डली",
      location: "काठमाडौँ",
    });
    assertStatus(res, 201);
    expect(res.data.name).toBe("अनुग्रह मण्डली");
    expect(res.data.city).toBe("काठमाडौँ");
    expect(typeof res.data.slug).toBe("string");
    expect(res.data.slug.length).toBeGreaterThan(0);
  });

  it("T2-F2-05: Missing Required Fields in Registration Payload", async () => {
    // Missing name
    const resMissingName = await client.post("/api/v1/umbrella/branches", {
      location: "Dharan",
    });
    expect(resMissingName.status).toBe(400);

    // Missing location
    const resMissingLocation = await client.post("/api/v1/umbrella/branches", {
      name: "Dharan Branch",
    });
    expect(resMissingLocation.status).toBe(400);
  });

  it("T2-F2-06: Maximum Length Boundary for Name and Location (255 Characters)", async () => {
    const validMax = await client.post("/api/v1/umbrella/branches", {
      name: "A".repeat(255),
      location: "B".repeat(255),
    });
    assertStatus(validMax, 201);
    expect(validMax.data.name.length).toBe(255);

    // Exceeding 255 chars
    const exceedMax = await client.post("/api/v1/umbrella/branches", {
      name: "A".repeat(256),
      location: "Pokhara",
    });
    expect(exceedMax.status).toBe(400);
  });
});
