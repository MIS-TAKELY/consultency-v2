import { Module } from "@nestjs/common";
import { AttendanceRepository } from "./repositories/attendance.repository";
import { RecordAttendanceService } from "./services/record-attendance.service";
import { AttendanceController } from "./controllers/attendance.controller";

@Module({
  controllers: [AttendanceController],
  providers: [AttendanceRepository, RecordAttendanceService],
  exports: [AttendanceRepository, RecordAttendanceService],
})
export class AttendanceModule {}
