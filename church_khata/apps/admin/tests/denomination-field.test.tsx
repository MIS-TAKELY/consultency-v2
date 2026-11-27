import { describe, expect, test } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { DenominationField } from "../components/denomination-field";
import {
  DENOMINATION_OPTIONS,
  OTHER_DENOMINATION,
  resolveDenomination,
} from "../lib/denominations";

function render(choice: string, customValue = "") {
  return renderToString(
    <DenominationField
      choice={choice}
      customValue={customValue}
      onChoiceChange={() => {}}
      onCustomValueChange={() => {}}
    />
  );
}

describe("Tenant denomination dropdown", () => {
  test("lists common denominations plus an Other option", () => {
    const html = render("");
    expect(html).toContain("Denomination / Affiliation");
    expect(html).toContain("Select a denomination");
    for (const option of DENOMINATION_OPTIONS) {
      expect(html).toContain(option);
    }
    expect(html).toContain("Other (write your own)");
    expect(html).not.toContain("Custom denomination / affiliation");
  });

  test("reveals a write-in field when Other is selected", () => {
    const html = render(OTHER_DENOMINATION, "Calvary Fellowship Network");
    expect(html).toContain("Custom denomination / affiliation");
    expect(html).toContain("Calvary Fellowship Network");
  });

  test("hides the write-in field for a preset denomination", () => {
    const html = render("Catholic");
    expect(html).not.toContain("Custom denomination / affiliation");
  });

  test("resolves the stored value from the choice", () => {
    expect(resolveDenomination("Baptist", "ignored")).toBe("Baptist");
    expect(resolveDenomination(OTHER_DENOMINATION, "  Grace Fellowship  ")).toBe(
      "Grace Fellowship"
    );
  });
});
