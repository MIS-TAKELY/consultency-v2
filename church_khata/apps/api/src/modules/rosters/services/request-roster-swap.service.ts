import { Injectable } from "@nestjs/common";
import { DutyRosterRepository, DutyRosterRecord } from "../repositories/duty-roster.repository";

export class RequestRosterSwapDto {
  rosterId!: string;
  swapWithMemberName!: string;
  reason!: string;
}

@Injectable()
export class RequestRosterSwapService {
  constructor(private readonly repository: DutyRosterRepository) {}

  async execute(dto: RequestRosterSwapDto): Promise<DutyRosterRecord> {
    if (!dto.swapWithMemberName || !dto.reason) {
      throw new Error("Target swap member name and reason are required.");
    }

    const updated = await this.repository.requestSwap(
      dto.rosterId,
      dto.swapWithMemberName,
      dto.reason,
    );

    if (!updated) {
      throw new Error(`Roster assignment not found: ${dto.rosterId}`);
    }

    return updated;
  }
}
