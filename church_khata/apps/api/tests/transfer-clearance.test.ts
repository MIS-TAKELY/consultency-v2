import { describe, expect, test } from "bun:test";
import { TransferRepository } from "../src/modules/transfers/repositories/transfer.repository";
import { MemberRepository } from "../src/modules/members/repositories/member.repository";
import { CreateTransferRequestService } from "../src/modules/transfers/services/create-transfer-request.service";
import { ClearTransferService } from "../src/modules/transfers/services/clear-transfer.service";
import { AcceptTransferService } from "../src/modules/transfers/services/accept-transfer.service";

describe("Church Relocation and Transfer Engine", () => {
  const transferRepo = new TransferRepository();
  const memberRepo = new MemberRepository();

  test("CreateTransferRequestService generates signed clearance certificate text", async () => {
    const service = new CreateTransferRequestService(transferRepo);
    const result = await service.execute({
      memberId: "mem-103",
      sourceTenantId: "t1",
      sourceBranchId: "br-ktm-central",
      destinationTenantId: "t1",
      destinationBranchId: "br-pokhara",
      reason: "Higher Education Transfer",
      attestationNote: "Active member in good standing with faithful worship involvement.",
      financialCleared: true,
    });

    expect(result.success).toBe(true);
    expect(result.status).toBe("CLEARED");
    expect(result.certificateText).toContain("RELOCATION & CLEARANCE CERTIFICATE");
    expect(result.certificateText).toContain("Verification Code: SHA256:");
    expect(result.digitalSignatureHash).toMatch(/^SHA256:[a-f0-9]{64}$/);
  });

  test("CreateTransferRequestService flags liabilities when financial clearance is false", async () => {
    const service = new CreateTransferRequestService(transferRepo);
    const result = await service.execute({
      memberId: "mem-104",
      sourceTenantId: "t1",
      sourceBranchId: "br-ktm-central",
      destinationTenantId: "t1",
      destinationBranchId: "br-pokhara",
      reason: "Job relocation",
      attestationNote: "Pastoral blessing with outstanding building pledge.",
      financialCleared: false,
    });

    expect(result.status).toBe("OUTSTANDING_PLEDGE_NOTED");
    expect(result.certificateText).toContain("Financial Standing: OUTSTANDING_PLEDGE_NOTED");
  });

  test("AcceptTransferService finalizes transfer and updates member local branch", async () => {
    const createService = new CreateTransferRequestService(transferRepo);
    const acceptService = new AcceptTransferService(transferRepo, memberRepo);

    const created = await createService.execute({
      memberId: "mem-102",
      sourceTenantId: "default-tenant",
      sourceBranchId: "br-ktm-central",
      destinationTenantId: "default-tenant",
      destinationBranchId: "br-pokhara",
      destinationBranchName: "Pokhara Lakeside Branch",
      reason: "Family relocation",
      attestationNote: "Full pastoral clearance",
    });

    const accepted = await acceptService.execute({
      transferId: created.transferId,
      memberId: "mem-102",
      destinationBranchId: "br-pokhara",
      destinationBranchName: "Pokhara Lakeside Branch",
    });

    expect(accepted.success).toBe(true);
    expect(accepted.status).toBe("COMPLETED");

    const updatedMember = await memberRepo.findById("mem-102");
    expect(updatedMember?.branchId).toBe("br-pokhara");
    expect(updatedMember?.currentLocationBadge).toContain("Pokhara Lakeside Branch");
  });
});
