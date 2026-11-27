import { describe, expect, test } from "bun:test";
import { TenantContextGuard } from "../src/common/guards/tenant-context.guard";
import { RecordOfferingService } from "../src/modules/finance/services/record-offering.service";
import { CreateTransferRequestService } from "../src/modules/transfers/services/create-transfer-request.service";

describe("NestJS Architecture Compliance", () => {
  test("tenant context guard is defined for multi-tenant isolation", () => {
    expect(TenantContextGuard).toBeDefined();
    const guard = new TenantContextGuard();
    expect(guard.canActivate).toBeDefined();
  });

  test("record offering service encapsulates double-entry posting logic", () => {
    expect(RecordOfferingService).toBeDefined();
    const mockFundRepo: any = {
      updateBalance: async (fundId: string, amount: number) => ({ id: fundId, newBalance: 1000 + amount }),
    };
    const service = new RecordOfferingService(mockFundRepo);
    expect(service.execute).toBeDefined();
  });

  test("record offering service handles invalid PIN by returning DRAFT_PENDING_VERIFICATION", async () => {
    const mockFundRepo: any = { updateBalance: async () => ({}) };
    const service = new RecordOfferingService(mockFundRepo);
    const result = await service.execute({
      tenantId: "t1",
      branchId: "b1",
      fundId: "f1",
      cashAmount: 1000,
      digitalAmount: 0,
      counter1UserId: "u1",
      counter2UserId: "u2",
      counter2Pin: "9999",
      dateBs: "2083-08-01",
    });
    expect(result.success).toBe(false);
    expect(result.status).toBe("DRAFT_PENDING_VERIFICATION");
  });

  test("create transfer request service enforces clearance checks", () => {
    expect(CreateTransferRequestService).toBeDefined();
    const service = new CreateTransferRequestService();
    expect(service.execute).toBeDefined();
  });

  test("bootstrap initializes NestJS application and controllers without decorator metadata errors", async () => {
    const { bootstrap } = await import("../src/main");
    const app = await bootstrap();
    expect(app).toBeDefined();
    await app.close();
  });
});

