export class UpdateMemberVisibilityDto {
  memberId?: string;
  umbrellaVisibility?: boolean;
  umbrellaVisibleFields?: Record<string, boolean>;
}
