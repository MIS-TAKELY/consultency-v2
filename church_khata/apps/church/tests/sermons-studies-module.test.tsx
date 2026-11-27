import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import SermonsPage from "../app/sermons/page";
import BibleStudiesPage from "../app/bible-studies/page";
import { BranchProvider } from "../lib/branch-context";

describe("Task 5: Sermons & Bible Studies Modules", () => {
  test("renders Sermons & Preaching Archive page with sermon series and outlines", () => {
    const html = renderToString(<SermonsPage />);

    // Header & Series
    expect(html).toContain("Sermons &amp; Preaching Archive");
    expect(html).toContain("The Gospel of John");
    expect(html).toContain("Kingdom Foundations");

    // Sermon card contents
    expect(html).toContain("The Good Shepherd Who Knows His Sheep");
    expect(html).toContain("John 10:1-18");
    expect(html).toContain("Ps. Barnabas Gurung");
    expect(html).toContain("Ps. Silas Shrestha");
  });

  test("renders Bible Studies & Small Groups page with active study circles", () => {
    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD" initialBranchId="ALL">
        <BibleStudiesPage />
      </BranchProvider>
    );

    // Header
    expect(html).toContain("Bible Studies &amp; Small Groups");

    // Group names and leaders
    expect(html).toContain("Central Kathmandu Midweek Fellowship");
    expect(html).toContain("Elder Silas Shrestha");
    expect(html).toContain("Wednesdays 6:30 PM");

    expect(html).toContain("Lalitpur Youth &amp; College Discipleship");
    expect(html).toContain("Epistle to the Ephesians");
  });
});

