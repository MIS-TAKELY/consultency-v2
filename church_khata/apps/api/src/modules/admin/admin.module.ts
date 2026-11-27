import { Module } from "@nestjs/common";
import { AdminRepository } from "./repositories/admin.repository";
import { AdminService } from "./services/admin.service";
import { MailService, getSharedMailService } from "./services/mail.service";
import { AdminController } from "./controllers/admin.controller";

@Module({
  controllers: [AdminController],
  providers: [
    AdminRepository,
    AdminService,
    {
      provide: MailService,
      useFactory: () => getSharedMailService(),
    },
  ],
  exports: [AdminRepository, AdminService, MailService],
})
export class AdminModule {}
