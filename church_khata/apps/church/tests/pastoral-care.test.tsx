import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import PastoralCarePage from "../app/pastoral-care/page";

describe("Task 5: Pastoral Care CRM Module", () => {
  test("renders Care Dashboard summary metrics: Open Cases, Risk Radar, Overdue", () => {
    const html = renderToString(<PastoralCarePage />);

    expect(html).toContain("Pastoral Care");
    expect(html).toContain("Open Cases");
    expect(html).toContain("Risk Radar");
    expect(html).toContain("Overdue Follow-ups");
  });

  test("renders Care Inbox table with filters: All Cases, My Cases, Risk (90+ days), Overdue", () => {
    const html = renderToString(<PastoralCarePage />);

    expect(html).toContain("All Cases");
    expect(html).toContain("My Cases");
    expect(html).toContain("Risk (90+ days)");
    expect(html).toContain("Overdue");
  });

  test("flags risk cases with no contact in 90+ days", () => {
    const html = renderToString(<PastoralCarePage />);

    expect(html).toContain("92 days ago");
    expect(html).toContain("Risk Radar Alert");
  });

  test("renders New Care Request modal button and trigger", () => {
    const html = renderToString(<PastoralCarePage />);

    expect(html).toContain("New Care Request");
  });

  test("renders Log Contact modal controls for recording care interactions", () => {
    const html = renderToString(
      <PastoralCarePage searchParams={{ caseId: "care-1" }} />
    );
    expect(html).toContain("Log Pastoral Interaction");
    expect(html).toContain("Rajendra Shrestha");
    expect(html).toContain("Contact Method");
  });
});

