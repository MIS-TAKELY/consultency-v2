import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  BRANCH_UI_PATHS,
  importRepoModule,
  startBranchTestServer,
  withProductionFetch,
  type BranchRecord,
  type BranchTestServer,
} from "../harness";

setDefaultTimeout(30_000);

describe("Tier 4 — Scenario 5: Duplicate Contact Error Recovery, Branch Deactivation & Promotion", () => {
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

  test("S5: Church Head recovers from duplicate email/code 409, deactivates a छोरी मण्डली, promotes another, and reactivates", async () => {
    const { apiClient } = await importRepoModule<any>(BRANCH_UI_PATHS.churchApiClient);

    await withProductionFetch(
      {
        baseUrl: srv.baseUrl,
        cookie: srv.churchHeadCookie,
        tenantId: srv.fixtures.tenantGrowth.id,
      },
      async () => {
        // 1. Attempt create with duplicate email -> 409 surfaces cleanly
        let conflictErr: Error | null = null;
        try {
          await apiClient.branches.createBranch({
            name: `Thimi Fellowship ${srv.fixtures.nonce}`,
            city: "Bhaktapur",
            email: srv.fixtures.growthMainBranch.email,
            parentBranchId: srv.fixtures.growthMainBranch.id,
          });
        } catch (err: any) {
          conflictErr = err;
        }
        expect(conflictErr).not.toBeNull();
        expect(conflictErr!.message).toMatch(/already exists/i);

        // 2. Recover with unique email
        const created: BranchRecord = await apiClient.branches.createBranch({
          name: `Thimi Fellowship ${srv.fixtures.nonce}`,
          city: "Bhaktapur",
          email: `thimi-${srv.fixtures.nonce}@grace.org.np`,
          parentBranchId: srv.fixtures.growthMainBranch.id,
        });
        expect(created.isActive).toBe(true);
        expect(created.parentBranchId).toBe(srv.fixtures.growthMainBranch.id);

        // 3. Deactivate the छोरी मण्डली
        const deactivated: BranchRecord = await apiClient.branches.updateBranch(created.id, {
          isActive: false,
        });
        expect(deactivated.isActive).toBe(false);

        // 4. Promote to independent top-level branch and reactivate
        const promoted: BranchRecord = await apiClient.branches.updateBranch(created.id, {
          parentBranchId: null,
          isActive: true,
        });
        expect(promoted.parentBranchId).toBeNull();
        expect(promoted.parentBranchName).toBeNull();
        expect(promoted.isActive).toBe(true);
      },
    );
  });
});
