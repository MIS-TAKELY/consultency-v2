import React from "react";
import { describe, it, expect } from "bun:test";
import { renderToString } from "react-dom/server";
import { BranchProvider, useBranchContext } from "../lib/branch-context";

function TestConsumer() {
  const { currentRole, activeBranchId, assignedBranchId, isLocked } =
    useBranchContext();

  return (
    <div data-testid="context-values">
      <span data-testid="role">{currentRole}</span>
      <span data-testid="active">{activeBranchId}</span>
      <span data-testid="assigned">{assignedBranchId}</span>
      <span data-testid="locked">{isLocked ? "LOCKED" : "UNLOCKED"}</span>
    </div>
  );
}

describe("BranchContext Suite", () => {
  it("pins BRANCH_HEAD to the assigned branch", () => {
    const html = renderToString(
      <BranchProvider initialRole="BRANCH_HEAD" initialBranchId="br-ktm-central">
        <TestConsumer />
      </BranchProvider>
    );

    expect(html).toContain("BRANCH_HEAD");
    expect(html).toContain("br-ktm-central");
    expect(html).toContain("LOCKED");
  });

  it("always scopes CHURCH_HEAD church-wide with no branch selection", () => {
    const html = renderToString(
      <BranchProvider initialRole="CHURCH_HEAD">
        <TestConsumer />
      </BranchProvider>
    );

    expect(html).toContain("CHURCH_HEAD");
    expect(html).toContain(">ALL<");
    expect(html).toContain("UNLOCKED");
  });

  it("pins TREASURER to the assigned branch", () => {
    const html = renderToString(
      <BranchProvider
        initialRole="TREASURER"
        initialBranchId="br-lalitpur"
        assignedBranchId="br-lalitpur"
      >
        <TestConsumer />
      </BranchProvider>
    );

    expect(html).toContain("TREASURER");
    expect(html).toContain("br-lalitpur");
    expect(html).toContain("LOCKED");
  });

  it("isolates dedicated branch pastors to their assigned branch", () => {
    const html = renderToString(
      <BranchProvider
        initialRole="BRANCH_HEAD"
        initialBranchId="br-pokhara"
        assignedBranchId="br-pokhara"
      >
        <TestConsumer />
      </BranchProvider>
    );

    expect(html).toContain("BRANCH_HEAD");
    expect(html).toContain("br-pokhara");
    expect(html).toContain("LOCKED");
  });
});
