import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  assertStatus,
  assertValidBranchRecord,
  startBranchTestServer,
  type BranchRecord,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 1 — F1: Branch / छोरी मण्डली Session & Role Hardening", () => {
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

  test("F1-01: CHURCH_HEAD session can create a branch via POST /api/v1/branches", async () => {
    const res = await srv.churchHeadClient.post<BranchRecord>("/api/v1/branches", {
      name: `Chabahil Fellowship ${srv.fixtures.nonce}`,
      city: "Kathmandu",
      parentBranchId: srv.fixtures.growthMainBranch.id,
    });
    assertStatus(res, 201, "CHURCH_HEAD create branch");
    assertValidBranchRecord(res.data);
    expect(res.data.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);
  });

  test("F1-02: PASTOR session can create a top-level branch via POST /api/v1/branches", async () => {
    const res = await srv.pastorClient.post<BranchRecord>("/api/v1/branches", {
      name: `Butwal Hub ${srv.fixtures.nonce}`,
      city: "Butwal",
    });
    assertStatus(res, 201, "PASTOR create branch");
    assertValidBranchRecord(res.data);
    expect(res.data.parentBranchId).toBeNull();
  });

  test("F1-03: CHURCH_HEAD session can update a branch via PATCH /api/v1/branches/:branchId", async () => {
    const res = await srv.churchHeadClient.patch<BranchRecord>(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { city: "Pokhara Lakeside" },
    );
    assertStatus(res, 200, "CHURCH_HEAD patch branch");
    expect(res.data.city).toBe("Pokhara Lakeside");
  });

  test("F1-04: BRANCH_HEAD session is rejected (403) on POST and PATCH /api/v1/branches", async () => {
    const postRes = await srv.branchHeadClient.post("/api/v1/branches", {
      name: `Unauthorized Branch ${srv.fixtures.nonce}`,
      city: "Pokhara",
    });
    assertStatus(postRes, 403, "BRANCH_HEAD POST rejected");

    const patchRes = await srv.branchHeadClient.patch(
      `/api/v1/branches/${srv.fixtures.growthSecondaryBranch.id}`,
      { name: "Hijacked Name" },
    );
    assertStatus(patchRes, 403, "BRANCH_HEAD PATCH rejected");
  });

  test("F1-05: TREASURER and MEMBER sessions are rejected (403) on POST and PATCH /api/v1/branches", async () => {
    const treasPost = await srv.treasurerClient.post("/api/v1/branches", {
      name: `Treasurer Branch ${srv.fixtures.nonce}`,
      city: "Lalitpur",
    });
    assertStatus(treasPost, 403, "TREASURER POST rejected");

    const treasPatch = await srv.treasurerClient.patch(
      `/api/v1/branches/${srv.fixtures.growthChoriMandaliBranch.id}`,
      { name: "Treasurer Edit" },
    );
    assertStatus(treasPatch, 403, "TREASURER PATCH rejected");

    const memPost = await srv.memberClient.post("/api/v1/branches", {
      name: `Member Branch ${srv.fixtures.nonce}`,
      city: "Kathmandu",
    });
    assertStatus(memPost, 403, "MEMBER POST rejected");

    const memPatch = await srv.memberClient.patch(
      `/api/v1/branches/${srv.fixtures.growthMainBranch.id}`,
      { name: "Member Edit" },
    );
    assertStatus(memPatch, 403, "MEMBER PATCH rejected");
  });

  test("F1-06: Spoofed x-user-role header cannot escalate unauthenticated or BRANCH_HEAD requests", async () => {
    const unauthRes = await srv.client
      .withTenant(srv.fixtures.tenantGrowth.id)
      .withRole("CHURCH_HEAD")
      .post("/api/v1/branches", {
        name: `Unauth Spoof ${srv.fixtures.nonce}`,
        city: "Kathmandu",
      });
    assertStatus(unauthRes, [401, 403], "Unauthenticated spoof rejected");

    const escalatedRes = await srv.branchHeadClient
      .withRole("CHURCH_HEAD")
      .post("/api/v1/branches", {
        name: `BranchHead Spoof ${srv.fixtures.nonce}`,
        city: "Pokhara",
      });
    assertStatus(escalatedRes, 403, "BRANCH_HEAD header escalation rejected");
  });
});
