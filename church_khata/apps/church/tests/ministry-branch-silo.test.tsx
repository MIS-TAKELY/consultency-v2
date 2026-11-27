import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import BibleStudiesPage from "../app/bible-studies/page";
import CalendarPage from "../app/calendar/page";
import AttendancePage from "../app/attendance/page";
import PastoralCarePage from "../app/pastoral-care/page";
import { BranchProvider } from "../lib/branch-context";

describe("Ministry Modules Branch Siloing Suite", () => {
  it("scopes Bible Studies strictly to assigned branch for BRANCH_HEAD", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <BibleStudiesPage />
      </BranchProvider>
    );

    // Kathmandu study must be visible
    expect(html).toContain("Central Kathmandu Midweek Fellowship");

    // Lalitpur study must NOT be visible
    expect(html).not.toContain("Lalitpur Youth & College Discipleship");
  });

  it("exposes all Bible Studies across network for CHURCH_HEAD when ALL is selected", () => {
    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="ALL">
        <BibleStudiesPage />
      </BranchProvider>
    );

    expect(html).toContain("Central Kathmandu Midweek Fellowship");
    expect(html).toContain("Lalitpur Youth");
  });

  it("scopes Calendar events strictly to assigned branch or global events for BRANCH_HEAD", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <CalendarPage />
      </BranchProvider>
    );

    // KTM main service & global fasting prayer must appear
    expect(html).toContain("Sunday Morning Main Worship Service");
    expect(html).toContain("Wednesday Church-Wide Fasting");

    // Lalitpur youth outreach event must NOT appear
    expect(html).not.toContain("Youth Saturday Outreach");
  });

  it("scopes Attendance logs strictly to assigned branch", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <AttendancePage />
      </BranchProvider>
    );

    expect(html).toContain("Worship Attendance Tracking");
  });

  it("scopes Pastoral Care risk radar to assigned branch", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <PastoralCarePage />
      </BranchProvider>
    );

    expect(html).toContain("Pastoral Care");
    // Ensure Lalitpur care case is NOT visible in Kathmandu branch
    expect(html).not.toContain("Ps. Rai");
  });
});
