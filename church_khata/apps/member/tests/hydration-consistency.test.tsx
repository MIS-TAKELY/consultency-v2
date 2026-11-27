import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import MemberHomePage from "../app/page";
import MyGivingPage from "../app/giving/page";
import MemberAttendanceCheckInPage from "../app/attendance/page";
import MyDutyRosterPage from "../app/roster/page";
import MyFamilyPage from "../app/family/page";
import MemberProfileSettingsPage from "../app/profile/page";
import { MemberShell } from "../components/member-shell";
import { LoginForm } from "../components/login-form";

function renderServerVsClientInitial(element: React.ReactElement) {
  const origEnv = process.env.NODE_ENV;
  const origMock = process.env.NEXT_PUBLIC_USE_MOCK;
  const origWindow = globalThis.window;

  try {
    (process.env as any).NODE_ENV = "production";
    delete process.env.NEXT_PUBLIC_USE_MOCK;
    delete (globalThis as any).window;
    const ssrHtml = renderToString(element);

    (globalThis as any).window = {
      location: {
        hostname: "sachin.localhost",
        search: "",
        origin: "http://sachin.localhost:3003",
      },
    };
    const clientInitialHtml = renderToString(element);
    return { ssrHtml, clientInitialHtml };
  } finally {
    (process.env as any).NODE_ENV = origEnv;
    if (origMock === undefined) {
      delete process.env.NEXT_PUBLIC_USE_MOCK;
    } else {
      process.env.NEXT_PUBLIC_USE_MOCK = origMock;
    }
    if (origWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = origWindow;
    }
  }
}

describe("Member App SSR vs Client Hydration Consistency", () => {
  test("Member portal pages render matching SSR and initial client skeleton HTML in production mode", () => {
    for (const element of [
      <MemberHomePage key="home" />,
      <MyGivingPage key="giving" />,
      <MemberAttendanceCheckInPage key="attendance" />,
      <MyDutyRosterPage key="roster" />,
      <MyFamilyPage key="family" />,
      <MemberProfileSettingsPage key="profile" />,
    ]) {
      const { ssrHtml, clientInitialHtml } = renderServerVsClientInitial(element);
      expect(ssrHtml).toBe(clientInitialHtml);
      expect(ssrHtml).toContain("animate-pulse");
    }
  });

  test("MemberShell and LoginForm SSR HTML match initial client render", () => {
    const shell = renderServerVsClientInitial(
      <MemberShell>
        <div>Body</div>
      </MemberShell>
    );
    expect(shell.ssrHtml).toBe(shell.clientInitialHtml);

    const login = renderServerVsClientInitial(<LoginForm />);
    expect(login.ssrHtml).toBe(login.clientInitialHtml);
  });
});
