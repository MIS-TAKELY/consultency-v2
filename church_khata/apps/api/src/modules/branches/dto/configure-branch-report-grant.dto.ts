export type ReportRecipientScope = "HEAD" | "ALL" | "SELECTED";

export class ConfigureBranchReportGrantDto {
  enabled!: boolean;
  recipientScope!: ReportRecipientScope;
  recipientBranchIds?: string[];
  allowedFieldKeys!: string[];
}
