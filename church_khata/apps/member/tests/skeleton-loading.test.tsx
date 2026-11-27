import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { MemberHomeSkeleton } from "../app/page";
import MemberLoading from "../app/loading";

describe("Member App Skeleton Loading Suite", () => {
  test("MemberHomeSkeleton renders mobile personal-wallet skeleton without mock session data", () => {
    const html = renderToString(<MemberHomeSkeleton />);

    expect(html).toContain("member-home-skeleton");
    expect(html).toContain("animate-pulse");

    // Must NOT show fake member session
    expect(html).not.toContain("Barnabas Gurung");
    expect(html).not.toContain("MEM-001");
    expect(html).not.toContain("Kathmandu Central Hall");
  });

  test("MemberLoading (loading.tsx) renders mobile stream skeleton", () => {
    const html = renderToString(<MemberLoading />);
    expect(html).toContain("member-page-skeleton");
    expect(html).toContain("animate-pulse");
    expect(html).toContain("data-testid=\"skeleton\"");
  });
});

