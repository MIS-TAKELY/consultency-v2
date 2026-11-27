import { Controller, Get, Post, Body, Headers, UseGuards } from "@nestjs/common";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";
import { AttendanceRepository } from "../repositories/attendance.repository";
import { RecordAttendanceService, RecordAttendanceDto } from "../services/record-attendance.service";

@Controller("api/v1/attendance")
@UseGuards(TenantContextGuard)
export class AttendanceController {
  constructor(
    private readonly repository: AttendanceRepository,
    private readonly recordService: RecordAttendanceService,
  ) {}

  @Get()
  async getAttendanceRecords(
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
  ) {
    return this.repository.findAll(tenantId);
  }

  @Post()
  async recordAttendance(
    @Body() body: Omit<RecordAttendanceDto, "organizationId" | "branchId">,
    @Headers("x-tenant-id") tenantId: string = "default-tenant",
    @Headers("x-branch-id") branchId: string = "default-branch",
  ) {
    return this.recordService.execute({
      ...body,
      organizationId: tenantId,
      branchId,
    });
  }
}
