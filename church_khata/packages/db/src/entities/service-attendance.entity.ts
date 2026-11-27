export class ServiceAttendanceEntity {
  id: string = "";
  tenantId: string = "";
  branchId: string = "";
  serviceName: string = "";
  serviceDate: Date = new Date();
  dateBs: string = "";
  headcountMen: number = 0;
  headcountWomen: number = 0;
  headcountChildren: number = 0;
  headcountVisitors: number = 0;
  totalAttendance: number = 0;
  recordedByUserId: string = "";
  createdAt: Date = new Date();
}

