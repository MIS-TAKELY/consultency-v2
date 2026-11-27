import { Injectable } from "@nestjs/common";
import { AttendanceRepository, AttendanceRecord } from "../repositories/attendance.repository";

export class RecordAttendanceDto {
  organizationId!: string;
  branchId?: string;
  serviceDate!: string;
  serviceDateBs!: string;
  serviceType!: string;
  headcountMen!: number;
  headcountWomen!: number;
  headcountChildren!: number;
  headcountVisitors!: number;
  notes?: string;
}

@Injectable()
export class RecordAttendanceService {
  constructor(private readonly repository: AttendanceRepository) {}

  async execute(dto: RecordAttendanceDto): Promise<AttendanceRecord> {
    const totalAttendance =
      dto.headcountMen +
      dto.headcountWomen +
      dto.headcountChildren +
      dto.headcountVisitors;

    if (totalAttendance < 0) {
      throw new Error("Attendance count cannot be negative.");
    }

    const id = `att-${Date.now()}`;
    return this.repository.create({
      id,
      organizationId: dto.organizationId,
      branchId: dto.branchId,
      serviceDate: dto.serviceDate,
      serviceDateBs: dto.serviceDateBs,
      serviceType: dto.serviceType,
      headcountMen: dto.headcountMen,
      headcountWomen: dto.headcountWomen,
      headcountChildren: dto.headcountChildren,
      headcountVisitors: dto.headcountVisitors,
      totalAttendance,
      notes: dto.notes,
    });
  }
}
