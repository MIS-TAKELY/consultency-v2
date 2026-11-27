import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import ApprovalsPage from "../app/approvals/page";

describe("Task 6: Approval Inbox Module", () => {
  test("renders Approval Inbox title and categorized approval tabs", () => {
    const html = renderToString(<ApprovalsPage />);

    expect(html).toContain("Approval Inbox");
    expect(html).toContain("All Approvals");
    expect(html).toContain("Expense Approvals");
    expect(html).toContain("Membership Transfers");
  });

  test("renders pending expense approvals with threshold details", () => {
    const html = renderToString(<ApprovalsPage />);

    expect(html).toContain("NPR 15,000");
    expect(html).toContain("Chairs (Facilities)");
    expect(html).toContain("Alice Khadka");
  });

  test("renders pending membership transfer approval items", () => {
    const html = renderToString(<ApprovalsPage />);

    expect(html).toContain("Raj Shrestha");
    expect(html).toContain("Member transfer");
  });

  test("renders Approve and Reject action buttons for rows", () => {
    const html = renderToString(<ApprovalsPage />);

    expect(html).toContain("Approve");
    expect(html).toContain("Reject");
  });

  test("renders feedback alert container when an approval or rejection action is executed", () => {
    const html = renderToString(
      <ApprovalsPage searchParams={{ feedback: "Approved: Chairs (Facilities) - Authorization Recorded" }} />
    );
    expect(html).toContain("Approved: Chairs (Facilities)");
    expect(html).toContain("Authorization Recorded");
  });
});

