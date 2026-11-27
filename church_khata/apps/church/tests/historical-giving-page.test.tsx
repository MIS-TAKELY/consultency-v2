import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import {
  GIVING_CSV_TEMPLATE,
  HistoricalGivingForm,
  parseCsvLine,
  parseHistoricalGivingCsv,
} from "../app/finance/historical-giving/page";

const MEMBERS = [
  { id: "m-ram", fullName: "Ram Shrestha" },
  { id: "m-sita", fullName: "Sita Gurung" },
];

describe("Historical giving import screen", () => {
  it("explains dated gifts versus summary totals for old paper records", () => {
    const html = renderToString(
      <HistoricalGivingForm initialMembers={MEMBERS} />,
    );

    expect(html).toContain("Bring in old giving records");
    expect(html).toContain("when you know it");
    expect(html).toContain("record one clearly labelled total instead");
    expect(html).toContain("never shown as a dated gift");
    expect(html).toContain("Exact gift with date");
    expect(html).toContain("Only a total");
  });

  it("offers the members, giving types and the import steps", () => {
    const html = renderToString(
      <HistoricalGivingForm initialMembers={MEMBERS} />,
    );

    expect(html).toContain("Ram Shrestha");
    expect(html).toContain("Sita Gurung");
    expect(html).toContain("Tithe");
    expect(html).toContain("Offering");
    expect(html).toContain("Records are complete up to");
    expect(html).toContain("Add row");
    expect(html).toContain("Check rows");
    expect(html).toContain("Import records");
    expect(html).toContain("No rows yet");
  });

  it("offers a CSV upload and a template", () => {
    const html = renderToString(
      <HistoricalGivingForm initialMembers={MEMBERS} />,
    );

    expect(html).toContain("Upload a CSV");
    expect(html).toContain("Choose CSV file");
    expect(html).toContain("Download CSV template");
    expect(html).toContain("giving-history-template.csv");
  });

  it("parses the template into a dated row and a summary row", () => {
    const parsed = parseHistoricalGivingCsv(GIVING_CSV_TEMPLATE);

    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toEqual({
      memberName: "Ram Shrestha",
      givingType: "TITHE",
      entryMode: "DATED",
      amount: 1500,
      date: "2025-01-05",
      period: "",
      note: "",
    });
    expect(parsed.rows[1]).toMatchObject({
      memberName: "Sita Gurung",
      entryMode: "SUMMARY",
      amount: 24000,
      period: "2080/81",
      note: "Old book total",
    });
  });

  it("handles quoted names, blank lines and an inferred summary mode", () => {
    expect(parseCsvLine('"Shrestha, Ram",TITHE,DATED,500,2025-02-02,,')).toEqual([
      "Shrestha, Ram",
      "TITHE",
      "DATED",
      "500",
      "2025-02-02",
      "",
      "",
    ]);

    const parsed = parseHistoricalGivingCsv(
      "member,giving_type,entry_mode,amount,date,period,note\n\nHari Thapa,OFFERING,,900,,2080/81,",
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({
      memberName: "Hari Thapa",
      entryMode: "SUMMARY",
      amount: 900,
      period: "2080/81",
    });
  });

  it("reports CSV problems by line so the church can fix the file", () => {
    const parsed = parseHistoricalGivingCsv(
      [
        "member,giving_type,entry_mode,amount,date,period,note",
        "Ram Shrestha,TITHE,DATED,abc,2025-01-05,,",
        "Sita Gurung,TITHE,DATED,1500,,",
        "Hari Thapa,TITHE,UNKNOWN,900,2025-01-05,,",
        "Broken Row,TITHE",
      ].join("\n"),
    );

    expect(parsed.rows).toHaveLength(0);
    expect(parsed.errors).toHaveLength(4);
    expect(parsed.errors[0]).toContain("Line 2: amount must be a number");
    expect(parsed.errors[1]).toContain("Line 3: a dated row needs its gift date");
    expect(parsed.errors[2]).toContain("Line 4: mode must be DATED or SUMMARY");
    expect(parsed.errors[3]).toContain("Line 5: needs member, type, amount");
  });

  it("does not allow importing before rows are checked", () => {
    const html = renderToString(
      <HistoricalGivingForm initialMembers={MEMBERS} />,
    );

    // The import button is present but disabled until a preview has no problems.
    expect(html).toContain("Import records");
    expect(html).toContain("disabled");
  });
});
