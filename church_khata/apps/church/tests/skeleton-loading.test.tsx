import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChurchDashboardView, ChurchDashboardSkeleton } from "../components/church-dashboard-view";
import ChurchLoading from "../app/loading";

describe("Church App Skeleton Loading Suite", () => {
  test("ChurchDashboardView with loading={true} renders skeleton instead of mock datasets", () => {
    const html = renderToString(<ChurchDashboardView loading={true} />);

    // Must contain skeleton container and pulse animation
    expect(html).toContain("church-dashboard-skeleton");
    expect(html).toContain("animate-pulse");

    // Must NOT contain populated mock data during loading
    expect(html).not.toContain("Barnabas Gurung");
    expect(html).not.toContain("John Ram");
    expect(html).not.toContain("General Operating Fund");
    expect(html).not.toContain("345,000");
  });

  test("ChurchDashboardSkeleton primitive renders accessible loading placeholders", () => {
    const html = renderToString(<ChurchDashboardSkeleton />);
    expect(html).toContain("church-dashboard-skeleton");
    expect(html).toContain("animate-pulse");
    expect(html).toContain("data-testid=\"skeleton\"");
  });

  test("ChurchLoading (loading.tsx) renders Next.js page stream skeleton", () => {
    const html = renderToString(<ChurchLoading />);
    expect(html).toContain("church-page-skeleton");
    expect(html).toContain("animate-pulse");
    expect(html).toContain("data-testid=\"skeleton\"");
  });
});

