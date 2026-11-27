import { describe, expect, test, beforeEach } from "bun:test";
import {
  getCategories,
  getActiveCategories,
  saveCategory,
  updateCategory,
  deleteCategory,
  resetToDefaultCategories,
  FinancialCategory,
} from "../lib/category-store";

describe("Task 1: Financial Category Store", () => {
  beforeEach(() => {
    resetToDefaultCategories();
  });

  test("loads initial default income and expense presets per blueprint", () => {
    const categories = getCategories();
    expect(categories.length).toBeGreaterThanOrEqual(15);

    const incomeCategories = getActiveCategories("INCOME");
    const expenseCategories = getActiveCategories("EXPENSE");

    expect(incomeCategories.length).toBeGreaterThanOrEqual(7);
    expect(expenseCategories.length).toBeGreaterThanOrEqual(8);

    // Verify key income presets
    const incomeNames = incomeCategories.map((c) => c.name);
    expect(incomeNames).toContain("Sunday Service Offering");
    expect(incomeNames).toContain("Tithes & Regular Giving");
    expect(incomeNames).toContain("Thanksgiving Offering");
    expect(incomeNames).toContain("Building Pledge & Donation");

    // Verify key expense presets
    const expenseNames = expenseCategories.map((c) => c.name);
    expect(expenseNames).toContain("Facilities & Rent");
    expect(expenseNames).toContain("Utilities & Electricity");
    expect(expenseNames).toContain("Pastoral Honorarium & Stipend");
    expect(expenseNames).toContain("Benevolence & Emergency Care");
  });

  test("preserves optional fields (defaultFundName and description) on presets", () => {
    const categories = getCategories();
    const tithes = categories.find((c) => c.name === "Tithes & Regular Giving");
    expect(tithes).toBeDefined();
    expect(tithes?.defaultFundName).toBe("General Operating Fund");
    expect(tithes?.description).toBeDefined();

    const buildingPledge = categories.find((c) => c.name === "Building Pledge & Donation");
    expect(buildingPledge?.defaultFundName).toBe("Building Project Fund");
  });

  test("allows user to add custom category and auto-assigns id", () => {
    const created = saveCategory({
      name: "Youth Camp Registration",
      type: "INCOME",
      defaultFundName: "Youth Fellowship Fund",
      description: "Camp fees collected from families",
      isActive: true,
    });

    expect(created.id).toBeDefined();
    expect(created.name).toBe("Youth Camp Registration");
    expect(created.type).toBe("INCOME");

    const activeIncome = getActiveCategories("INCOME");
    expect(activeIncome.some((c) => c.name === "Youth Camp Registration")).toBe(true);
  });

  test("allows updating category properties and toggling active status", () => {
    const categories = getCategories();
    const first = categories[0];

    const updated = updateCategory(first.id, {
      name: `${first.name} (Updated)`,
      isActive: false,
    });

    expect(updated.name).toContain("(Updated)");
    expect(updated.isActive).toBe(false);

    // Should no longer appear in active list
    const active = getActiveCategories();
    expect(active.some((c) => c.id === first.id)).toBe(false);
  });

  test("allows deleting a custom category", () => {
    const custom = saveCategory({
      name: "Temporary Fundraiser",
      type: "INCOME",
      isActive: true,
    });

    deleteCategory(custom.id);
    const categories = getCategories();
    expect(categories.some((c) => c.id === custom.id)).toBe(false);
  });

  test("resetToDefaultCategories restores the original presets", () => {
    saveCategory({
      name: "Custom To Wipe",
      type: "EXPENSE",
      isActive: true,
    });

    const reset = resetToDefaultCategories();
    expect(reset.some((c) => c.name === "Custom To Wipe")).toBe(false);
    expect(reset.some((c) => c.name === "Sunday Service Offering")).toBe(true);
  });
});

