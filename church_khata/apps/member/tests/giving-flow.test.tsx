import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import MemberHomePage from "../app/page";
import MyGivingPage from "../app/giving/page";
import { QrOfferingSheet } from "../components/qr-offering-sheet";

describe("Member Giving & Stewardship Flow", () => {
  test("renders home page with member greeting and stewardship card", () => {
    const html = renderToString(<MemberHomePage />);
    expect(html).toContain("Grace &amp; Peace");
    expect(html).toContain("Stewardship Offering");
    expect(html).toContain("Give Offering");
    expect(html).toContain("Church Announcements");
  });

  test("renders giving page with YTD stewardship KPI and audited receipts", () => {
    const html = renderToString(<MyGivingPage />);
    expect(html).toContain("My Giving &amp; Tithes");
    expect(html).toContain("Year-To-Date");
    expect(html).toContain("Audited Receipts");
    expect(html).toContain("Recent Giving Receipts");
    expect(html).toContain("Export All (CSV)");
  });

  test("renders QR offering sheet modal when open with payment gateways", () => {
    const html = renderToString(
      <QrOfferingSheet isOpen={true} onClose={() => {}} />
    );
    expect(html).toContain("Digital Offering &amp; Tithes");
    expect(html).toContain("Offering Amount (NPR)");
    expect(html).toContain("FONEPAY QR");
    expect(html).toContain("ESEWA");
    expect(html).toContain("KHALTI");
    expect(html).toContain("Generate Payment QR");
  });
});
