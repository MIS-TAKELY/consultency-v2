import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import ChurchSettingsPage from "../app/settings/page";
import { BranchProvider } from "../lib/branch-context";
import {
  REPORT_FIELDS,
  validateGrantDraft,
} from "../components/report-sharing-panel";
import { BranchReportGrant } from "../lib/api-client";

const baseGrant: BranchReportGrant = {
  sourceBranchId: "br-ktm-central",
  enabled: false,
  recipientScope: "HEAD",
  recipientBranchIds: [],
  allowedFieldKeys: [],
};

function renderSharing(role: "BRANCH_HEAD" | "CHURCH_HEAD" = "BRANCH_HEAD") {
  return renderToString(
    <BranchProvider
      initialRole={role}
      initialBranchId="br-ktm-central"
      assignedBranchId="br-ktm-central"
    >
      <ChurchSettingsPage initialTab="SHARING" />
    </BranchProvider>,
  );
}

describe("Branch report sharing controls", () => {
  it("renders the sharing controls in the branch settings page", () => {
    const html = renderSharing();

    expect(html).toContain("Report Sharing with the Church Chain");
    expect(html).toContain("Off (default)");
    expect(html).toContain("Head church only");
    expect(html).toContain("All units in the chain");
    expect(html).toContain("Selected units");
    expect(html).toContain("Cash receipts total");
    expect(html).toContain("Active member count");
    expect(html).toContain("Preview: what recipients will see");
    expect(html).toContain("Save sharing settings");
  });

  it("starts switched off so nothing is exposed by default", () => {
    const html = renderSharing();
    expect(html).toContain(
      "Sharing is off. Nothing from",
    );
    expect(html).toContain("is visible to other church units.");
  });

  it("locks the controls for a read-only oversight view", () => {
    const html = renderSharing("CHURCH_HEAD");
    expect(html).toContain("Read-only. Only leadership of this church unit");
  });

  it("rejects enabling sharing without a field or a recipient", () => {
    expect(validateGrantDraft({ ...baseGrant, enabled: true })).toBe(
      "Select at least one report field before enabling sharing.",
    );
    expect(
      validateGrantDraft({
        ...baseGrant,
        enabled: true,
        allowedFieldKeys: ["finance.receipts"],
        recipientScope: "SELECTED",
      }),
    ).toBe("Select at least one church unit to receive this report.");
    expect(
      validateGrantDraft({
        ...baseGrant,
        enabled: true,
        allowedFieldKeys: ["finance.receipts"],
        recipientScope: "HEAD",
      }),
    ).toBeNull();
    expect(validateGrantDraft(baseGrant)).toBeNull();
  });

  it("only offers aggregate fields, never member-level detail", () => {
    expect(REPORT_FIELDS.map((field) => field.key)).toEqual([
      "finance.receipts",
      "finance.payments",
      "finance.netBalance",
      "members.count",
      "members.activeCount",
    ]);
  });
});
