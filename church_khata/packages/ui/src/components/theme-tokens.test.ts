import { describe, expect, test } from "bun:test";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

describe("Theme Tokens & Dependencies", () => {
  const cssPath = join(__dirname, "../styles/tokens.css");

  test("tokens.css exists and defines official Church Khata indigo brand and dark surfaces", () => {
    expect(existsSync(cssPath)).toBe(true);
    const css = readFileSync(cssPath, "utf8");
    // Primary brand indigo (#4F46E5) and hover (#4338CA)
    expect(css).toContain("--color-primary: #4F46E5;");
    expect(css).toContain("--color-primary-hover: #4338CA;");
    expect(css).toContain("--bg-canvas: #F9FAFB;");
    expect(css).toContain("--bg-card: #FFFFFF;");
    expect(css).toContain("--text-primary: #111827;");
    expect(css).toContain("--text-muted: #6B7280;");
    expect(css).toContain("--background:");
    expect(css).toContain("--card:");
    expect(css).toContain("--border:");
    expect(css).toContain("--foreground:");
    expect(css).toContain("--primary:");
    expect(css).toContain("--muted:");

    // Dark mode
    expect(css).toContain(".dark");
    expect(css).toContain("--bg-canvas: #080810;");
    expect(css).toContain("--bg-card: #16162A;");
    expect(css).toContain("--text-primary: #F0F0FA;");
    expect(css).toContain("--text-muted: #A0A0C0;");
    expect(css).toContain("--color-primary-accent: #818CF8;");
  });

  test("ui and consuming apps define lucide-react dependency", () => {
    const pkgPaths = [
      join(__dirname, "../../package.json"),
      join(__dirname, "../../../../apps/church/package.json"),
      join(__dirname, "../../../../apps/member/package.json"),
    ];

    for (const pkgPath of pkgPaths) {
      expect(existsSync(pkgPath)).toBe(true);
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      const hasLucide = Boolean(
        pkg.dependencies?.["lucide-react"] || pkg.devDependencies?.["lucide-react"]
      );
      expect(hasLucide).toBe(true);
    }
  });
});
