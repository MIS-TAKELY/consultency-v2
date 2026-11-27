import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import MemberProfileSettingsPage from "../app/profile/page";

const EMOJI_REGEX = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe("Milestone 3: Member Profile Umbrella Privacy Controls (/profile)", () => {
  it("renders Umbrella Network Privacy card between Profile Details and Nepal Privacy Act", () => {
    const html = renderToString(<MemberProfileSettingsPage />);

    expect(html).toContain("My Account &amp; Privacy");
    expect(html).toContain("Profile Details");
    expect(html).toContain("Umbrella Network Privacy");
    expect(html).toContain("Control your visibility across sister churches and branches in the umbrella network");
    expect(html).toContain("Data Protection (Privacy Act 2075 / GDPR)");
  });

  it("defaults directory appearance master toggle to unchecked and hidden", () => {
    const html = renderToString(<MemberProfileSettingsPage />);

    expect(html).toContain("Appear in Umbrella Network Directory");
    expect(html).toContain(
      "When disabled (default), your profile remains completely hidden from all other churches in the network"
    );
    expect(html).toContain("input-umbrella-directory-optin");
    // Confirm master checkbox is not checked in initial SSR markup
    expect(html).not.toMatch(/data-testid="input-umbrella-directory-optin"[^>]*checked/);
  });

  it("renders granular field selection controls defaulting to hidden", () => {
    const html = renderToString(<MemberProfileSettingsPage />);

    expect(html).toContain("Network Visible Fields (Granular Selection)");
    expect(html).toContain("Share Mobile Number");
    expect(html).toContain("Share Email Address");
    expect(html).toContain("Share Residential Address");
    expect(html).toContain("Share Church Ministry Role");
    expect(html).toContain("Save Visibility Settings");

    // Checkboxes default to unchecked
    expect(html).not.toMatch(/data-testid="checkbox-share-phone"[^>]*checked/);
    expect(html).not.toMatch(/data-testid="checkbox-share-email"[^>]*checked/);
    expect(html).not.toMatch(/data-testid="checkbox-share-address"[^>]*checked/);
    expect(html).not.toMatch(/data-testid="checkbox-share-church-role"[^>]*checked/);
  });

  it("strictly preserves all legacy compliance and account elements", () => {
    const html = renderToString(<MemberProfileSettingsPage />);

    expect(html).toContain("MEM-001");
    expect(html).toContain("Registered Mobile Number");
    expect(html).toContain("Allow transfer packet data sharing on relocation");
    expect(html).toContain("Request Copy of Personal Data (Data Portability)");
    expect(html).toContain("Sign Out of Member App");
  });

  it("strictly enforces zero emojis across the profile page", () => {
    const html = renderToString(<MemberProfileSettingsPage />);
    expect(EMOJI_REGEX.test(html)).toBe(false);
  });
});
