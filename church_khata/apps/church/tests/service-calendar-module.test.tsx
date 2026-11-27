import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import ActivitiesPage from "../app/activities/page";
import CalendarPage from "../app/calendar/page";

describe("Task 6: Service Production Liturgy & Ministry Calendar", () => {
  test("renders Activities page with Order of Service (Liturgy) tab and Presenter roles", () => {
    const html = renderToString(<ActivitiesPage initialTab="liturgy" />);

    // Header & Order of Service
    expect(html).toContain("Church Activities &amp; Volunteer Rosters");
    expect(html).toContain("Sunday Order of Service");
    expect(html).toContain("Volunteer Duty Rosters");

    // Liturgy timeline items & presenters
    expect(html).toContain("Call to Worship &amp; Opening Prayer");
    expect(html).toContain("Elder Silas Shrestha");
    expect(html).toContain("Liturgy Presenter");
    expect(html).toContain("Scripture Reading");
    expect(html).toContain("Priscilla Gurung");
    expect(html).toContain("Pastoral Prayer &amp; Announcements");
    expect(html).toContain("AV &amp; Media Projection");
  });

  test("renders Ministry Calendar page with scheduled church events", () => {
    const html = renderToString(<CalendarPage />);

    // Header
    expect(html).toContain("Ministry &amp; Service Calendar");

    // Events list
    expect(html).toContain("Sunday Morning Main Worship Service");
    expect(html).toContain("Worship Team &amp; AV Rehearsal");
    expect(html).toContain("Wednesday Church-Wide Fasting &amp; Prayer");
    expect(html).toContain("Main Sanctuary");
  });
});
