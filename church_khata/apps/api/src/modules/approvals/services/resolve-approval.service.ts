import { Injectable } from "@nestjs/common";
import { ApprovalsRepository, ApprovalItemRecord } from "../repositories/approvals.repository";

export class ResolveApprovalDto {
  approvalId!: string;
  decision?: "APPROVED" | "REJECTED";
  resolution?: "APPROVED" | "REJECTED";
  resolvedById?: string;
  resolvedByUserId?: string;
  notes?: string;
}

@Injectable()
export class ResolveApprovalService {
  constructor(private readonly repository: ApprovalsRepository) {}

  async execute(dto: ResolveApprovalDto): Promise<ApprovalItemRecord> {
    const item = await this.repository.findById(dto.approvalId);
    if (!item) {
      throw new Error(`Approval item not found: ${dto.approvalId}`);
    }

    const decision = dto.decision || dto.resolution || "APPROVED";
    const resolvedById = dto.resolvedById || dto.resolvedByUserId;

    const updated = await this.repository.resolve(
      dto.approvalId,
      decision,
      resolvedById,
      dto.notes,
    );

    return (
      updated || {
        ...item,
        status: decision,
        resolutionNotes: dto.notes,
      }
    );
  }
}
