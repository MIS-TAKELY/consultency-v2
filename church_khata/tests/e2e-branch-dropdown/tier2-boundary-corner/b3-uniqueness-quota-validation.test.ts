import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertStatus,
  startBranchTestServer,
  type BranchRecord,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 2 — B3: Uniqueness, Quota, & Input Validation Boundaries", () => {
  let srvHandle: BranchTestServer | undefined;
  let srv!: BranchTestServer;

  beforeAll(async () => {
    srvHandle = await startBranchTestServer();
    srv = srvHandle;
  }, 30_000);

  afterAll(async () => {
    if (srvHandle) {
      await srvHandle.stop();
      srvHandle = undefined;
    }
  }, 30_000);

  test("B3-01: POST /api/v1/branches rejects duplicate code (case-insensitive) within same tenant with 409", async () => {
    const res = await srv.churchHeadClient.post("/api/v1/branches", {
      name: `Dup Code Branch ${srv.fixtures.nonce}`,
      code: srv.fixtures.growthMainBranch.code.toLowerCase(),
      city: "Kathmandu",
    });
    assertStatus(res, 409, "duplicate code 409");
  });

  test("B3-02: POST /api/v1/branches rejects duplicate email (case-insensitive) within same tenant with 409", async () => {
    const res = await srv.churchHeadClient.post("/api/v1/branches", {
      name: `Dup Email Branch ${srv.fixtures.nonce}`,
      city: "Kathmandu",
      email: srv.fixtures.growthMainBranch.email.toUpperCase(),
    });
    assertStatus(res, 409, "duplicate email 409");
  });

  test("B3-03: POST /api/v1/branches rejects duplicate phone within same tenant with 409", async () => {
    const res = await srv.churchHeadClient.post("/api/v1/branches", {
      name: `Dup Phone Branch ${srv.fixtures.nonce}`,
      city: "Kathmandu",
      phone: srv.fixtures.growthMainBranch.phone,
    });
    assertStatus(res, 409, "duplicate phone 409");
  });

  test("B3-04: Same branch code in a DIFFERENT tenant is allowed (201)", async () => {
    const res = await srv.otherPastorClient.post<BranchRecord>("/api/v1/branches", {
      name: `Other Tenant Shared Code ${srv.fixtures.nonce}`,
      code: srv.fixtures.growthMainBranch.code,
      city: "Dharan",
    });
    assertStatus(res, 201, "same code in different org allowed");
    expect(res.data.code).toBe(srv.fixtures.growthMainBranch.code);
  });

  test("B3-05: PATCH /api/v1/branches/:branchId rejects colliding code/email/phone with sibling (409) but allows keeping own", async () => {
    const collideRes = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { code: srv.fixtures.growthMainBranch.code },
    );
    assertStatus(collideRes, 409, "PATCH sibling code collision");

    const selfSaveRes = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      {
        code: srv.fixtures.growthSecondaryBranch.code,
        email: srv.fixtures.growthSecondaryBranch.email,
        phone: srv.fixtures.growthSecondaryBranch.phone,
        address: "Updated Address Keeping Unique Fields",
      },
    );
    assertStatus(selfSaveRes, 200, "PATCH keeping own unique fields");
  });

  test("B3-06: STARTER plan (maxBranches=1) rejects 2nd branch creation with 400", async () => {
    const res = await srv.starterChurchHeadClient.post("/api/v1/branches", {
      name: `Starter Over Quota ${srv.fixtures.nonce}`,
      city: "Kathmandu",
    });
    assertStatus(res, 400, "STARTER branch quota reached");
  });

  test("B3-07: Empty or whitespace-only name is rejected (400) on POST and PATCH", async () => {
    const postRes = await srv.churchHeadClient.post("/api/v1/branches", {
      name: "   ",
      city: "Kathmandu",
    });
    assertStatus(postRes, 400, "whitespace name POST");

    const patchRes = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { name: "   " },
    );
    assertStatus(patchRes, 400, "whitespace name PATCH");
  });

  test("B3-08: Empty or whitespace-only city is rejected (400) on POST and PATCH", async () => {
    const postRes = await srv.churchHeadClient.post("/api/v1/branches", {
      name: `No City ${srv.fixtures.nonce}`,
      city: "   ",
    });
    assertStatus(postRes, 400, "whitespace city POST");

    const patchRes = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { city: "" },
    );
    assertStatus(patchRes, 400, "empty city PATCH");
  });

  test("B3-09: Invalid email format is rejected (400) on POST and PATCH", async () => {
    const postRes = await srv.churchHeadClient.post("/api/v1/branches", {
      name: `Bad Email ${srv.fixtures.nonce}`,
      city: "Kathmandu",
      email: "invalid-email-format",
    });
    assertStatus(postRes, 400, "invalid email POST");

    const patchRes = await srv.churchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { email: "not@valid" },
    );
    assertStatus(patchRes, 400, "invalid email PATCH");
  });

  test("B3-10: PATCH /api/v1/branches/:branchId returns 404 for non-existent branch UUID", async () => {
    const res = await srv.churchHeadClient.patch(
      `/api/v1/branches/${crypto.randomUUID()}`,
      { name: "Ghost Branch" },
    );
    assertStatus(res, 404, "missing branch UUID 404");
  });
});
