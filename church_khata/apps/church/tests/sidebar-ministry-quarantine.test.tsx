import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChurchSidebar, getNavLinksForRole } from "../components/church-sidebar";

describe("Task 1: Sidebar Role-Aware Navigation & Financial Quarantine", () => {
  test("exposes branch-scoped Smart Khata but quarantines consolidated finance for BRANCH_HEAD", () => {
    const html = renderToString(
      <ChurchSidebar currentRole="BRANCH_HEAD" activePath="/" />
    );

    // Branch-scoped Smart Khata (own branch cash book) is available
    expect(html).toContain("Smart Khata");
    // Consolidated finance remains quarantined
    expect(html).not.toContain("Monthly Pack");
    expect(html).not.toContain("Approval Inbox");

    // Ministry suite must be present
    expect(html).toContain("Worship &amp; Songs");
    expect(html).toContain("Sermons &amp; Teaching");
    expect(html).toContain("Bible Studies");
    expect(html).toContain("Ministry Calendar");

    // Pastoral & member care must remain
    expect(html).toContain("Members &amp; Families");
    expect(html).toContain("Attendance");
    expect(html).toContain("Pastoral Care");
    expect(html).toContain("Service Production");
    expect(html).toContain("Relocations");
  });

  test("renders financial tools and donor directory for TREASURER", () => {
    const html = renderToString(
      <ChurchSidebar currentRole="TREASURER" activePath="/" />
    );

    // Financial tools present
    expect(html).toContain("Smart Khata");
    expect(html).toContain("Monthly Pack");
    expect(html).toContain("Approval Inbox");
    expect(html).toContain("Members &amp; Donors");

    // Pastoral-only ministry modules hidden
    expect(html).not.toContain("Worship &amp; Songs");
    expect(html).not.toContain("Sermons &amp; Teaching");
    expect(html).not.toContain("Bible Studies");
  });

  test("getNavLinksForRole returns correct items for each role", () => {
    const branchLinks = getNavLinksForRole("BRANCH_HEAD");
    expect(branchLinks.some((l) => l.href === "/finance")).toBe(true);
    expect(branchLinks.some((l) => l.href === "/monthly-pack")).toBe(false);
    expect(branchLinks.some((l) => l.href === "/worship")).toBe(true);
    expect(branchLinks.some((l) => l.href === "/sermons")).toBe(true);
    expect(branchLinks.some((l) => l.href === "/bible-studies")).toBe(true);
    expect(branchLinks.some((l) => l.href === "/calendar")).toBe(true);

    const treasurerLinks = getNavLinksForRole("TREASURER");
    expect(treasurerLinks.some((l) => l.href === "/finance")).toBe(true);
    expect(treasurerLinks.some((l) => l.href === "/monthly-pack")).toBe(true);
    expect(treasurerLinks.some((l) => l.href === "/worship")).toBe(false);
  });
});

