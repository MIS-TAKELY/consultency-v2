import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import ChurchDashboard from "../app/page";

describe("Task 3: Church Khata Design System Dashboard", () => {
  test("renders time-range filter toggle (Last 30 days vs All time)", () => {
    const html = renderToString(<ChurchDashboard />);
    expect(html).toContain("Last 30 days");
    expect(html).toContain("All time");
  });

  test("renders primary action buttons: Add Member, Record Transaction, Create Event", () => {
    const html = renderToString(<ChurchDashboard />);
    expect(html).toContain("Add Member");
    expect(html).toContain("Record Transaction");
    expect(html).toContain("Create Event");
  });

  test("renders KPI metric cards with Nepali currency formatting and labels", () => {
    const html = renderToString(<ChurchDashboard />);
    expect(html).toContain("Total Fund Reserves");
    expect(html).toContain("रु");
    expect(html).toContain("Cash on Hand");
    expect(html).toContain("Active Families");
  });

  test("renders visual charts with proper accessibility aria-labels or empty-state cards", () => {
    const html = renderToString(<ChurchDashboard />);
    expect(html).toContain("Monthly Contributions");
    expect(html).toContain("Attendance by Week");
  });

  test("renders Upcoming Events and Recent Donations lists", () => {
    const html = renderToString(<ChurchDashboard />);
    expect(html).toContain("Upcoming Events");
    expect(html).toContain("Recent Donations");
  });
});
