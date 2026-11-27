import { Injectable } from "@nestjs/common";
import { PastoralCareRepository, PastoralCaseRecord } from "../repositories/pastoral-care.repository";

export class LogCareCaseDto {
  organizationId!: string;
  branchId?: string;
  memberId!: string;
  assignedPastorId?: string;
  title!: string;
  category!: "VISITATION" | "COUNSELING" | "HOSPITAL" | "BEREAVEMENT" | string;
  priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  notes?: string;
  followUpDateBs?: string;
}

@Injectable()
export class LogCareCaseService {
  constructor(private readonly repository: PastoralCareRepository) {}

  async execute(dto: LogCareCaseDto): Promise<PastoralCaseRecord> {
    if (!dto.title || !dto.category || !dto.memberId) {
      throw new Error("Case title, category, and memberId are required.");
    }

    const id = `care-${Date.now()}`;
    return this.repository.create({
      id,
      organizationId: dto.organizationId,
      branchId: dto.branchId,
      memberId: dto.memberId,
      assignedPastorId: dto.assignedPastorId,
      title: dto.title,
      category: dto.category,
      priority: dto.priority || "MEDIUM",
      status: "OPEN",
      notes: dto.notes,
      followUpDateBs: dto.followUpDateBs,
      overdueDays: 0,
      createdAt: new Date(),
    });
  }
}
