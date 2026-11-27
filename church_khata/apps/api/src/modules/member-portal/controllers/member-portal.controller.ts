import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Query,
  Headers,
  UseGuards,
} from "@nestjs/common";
import { TenantContextGuard } from "../../../common/guards/tenant-context.guard";
import {
  MemberPortalService,
  DigitalOfferingQrDto,
  UpdateMemberProfileDto,
} from "../services/member-portal.service";

@Controller("api/v1/member-portal")
@UseGuards(TenantContextGuard)
export class MemberPortalController {
  constructor(private readonly service: MemberPortalService) {}

  @Get("me")
  async getMe(@Query("memberId") memberId: string = "mem-101") {
    return this.service.getMe(memberId);
  }

  @Get("giving-summary")
  async getGivingSummary(
    @Query("memberId") memberId: string = "mem-101",
  ) {
    return this.service.getGivingSummary(memberId);
  }

  @Post("digital-offering-qr")
  async generateQr(@Body() body: DigitalOfferingQrDto) {
    return this.service.generateDigitalOfferingQr(body);
  }

  @Get("duties")
  async getDuties(@Query("memberId") memberId: string = "mem-101") {
    return this.service.getMyDuties(memberId);
  }

  @Post("duty-swap")
  async requestDutySwap(
    @Body() body: { dutyId: string; swapWithMemberName: string; reason: string },
  ) {
    return this.service.requestDutySwap(
      body.dutyId,
      body.swapWithMemberName,
      body.reason,
    );
  }

  @Get("family")
  async getFamily(@Query("memberId") memberId: string = "mem-101") {
    return this.service.getFamily(memberId);
  }

  @Patch("profile")
  async updateProfile(@Body() body: UpdateMemberProfileDto) {
    const memberId = body.memberId || "mem-101";
    return this.service.updateProfile(memberId, body);
  }

  @Post("profile")
  async updateProfilePost(@Body() body: UpdateMemberProfileDto) {
    return this.updateProfile(body);
  }
}
