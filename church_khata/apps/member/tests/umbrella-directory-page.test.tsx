import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import MemberDirectoryPage from "../app/directory/page";

const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe("Milestone 3: Member Umbrella Directory Page (/directory)", () => {
  it("renders page header and connected umbrella network title", () => {
    const html = renderToString(<MemberDirectoryPage />);

    expect(html).toContain("Umbrella Network Directory");
    expect(html).toContain("Connected fellowship directory for");
    expect(html).toContain("Central Head Church");
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it("renders privacy policy callout with link to profile settings", () => {
    const html = renderToString(<MemberDirectoryPage />);

    expect(html).toContain("Only members and branches that explicitly opted in are listed");
    expect(html).toContain("Privacy Settings");
    expect(html).toContain("/profile");
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it("renders graceful empty state when no entities are opted in", () => {
    const html = renderToString(<MemberDirectoryPage />);

    expect(html).toContain("Umbrella Directory is Empty");
    expect(html).toContain(
      "Sub-branches and members default to hidden until they explicitly opt in"
    );
    expect(html).toContain("Manage My Visibility");
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });

  it("enforces zero emojis across all rendered markup", () => {
    const html = renderToString(<MemberDirectoryPage />);
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });
});
