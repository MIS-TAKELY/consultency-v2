import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "fs";
import { join } from "path";

describe("Monorepo Full Suite Verification", () => {
  const rootDir = join(__dirname, "..");

  test("all 4 applications and 3 packages exist and have valid package.json", () => {
    const workspaces = [
      "apps/admin",
      "apps/church",
      "apps/member",
      "apps/api",
      "packages/ui",
      "packages/db",
      "packages/message",
    ];

    for (const ws of workspaces) {
      const pkgPath = join(rootDir, ws, "package.json");
      expect(existsSync(pkgPath)).toBe(true);
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      expect(pkg.name).toBeDefined();
    }
  });

  test("all apps import and consume @church-khata/ui design system tokens", () => {
    const apps = ["apps/admin", "apps/church", "apps/member"];
    for (const app of apps) {
      const layoutPath = join(rootDir, app, "app/layout.tsx");
      expect(existsSync(layoutPath)).toBe(true);
      const layoutContent = readFileSync(layoutPath, "utf8");
      expect(layoutContent).toContain("@church-khata/ui");
    }
  });

  test("visual guideline audit: no raw gradient utility classes exist in apps/church or apps/member", () => {
    const forbiddenPatterns = [
      /from-blue-600/i,
      /to-indigo-700/i,
      /from-emerald-600/i,
      /to-teal-700/i,
      /bg-blue-600/i,
      /bg-gradient-to-/i,
    ];

    const targetDirs = [
      join(rootDir, "apps/church/app"),
      join(rootDir, "apps/church/src"),
      join(rootDir, "apps/member/app"),
      join(rootDir, "apps/member/src"),
    ];

    const collectFiles = (dir: string): string[] => {
      if (!existsSync(dir)) return [];
      const { readdirSync, statSync } = require("fs");
      const entries = readdirSync(dir);
      let files: string[] = [];
      for (const entry of entries) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) {
          files = files.concat(collectFiles(full));
        } else if (entry.endsWith(".tsx") || entry.endsWith(".ts") || entry.endsWith(".css")) {
          files.push(full);
        }
      }
      return files;
    };

    const files = targetDirs.flatMap(collectFiles);
    expect(files.length).toBeGreaterThan(15);

    const violations: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      for (const pattern of forbiddenPatterns) {
        if (pattern.test(content)) {
          violations.push(`${file} matches ${pattern}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test("visual guideline audit: no emojis exist in apps/church or apps/member headers, navigation, or cards", () => {
    const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

    const targetDirs = [
      join(rootDir, "apps/church/app"),
      join(rootDir, "apps/church/src"),
      join(rootDir, "apps/member/app"),
      join(rootDir, "apps/member/src"),
    ];

    const collectFiles = (dir: string): string[] => {
      if (!existsSync(dir)) return [];
      const { readdirSync, statSync } = require("fs");
      const entries = readdirSync(dir);
      let files: string[] = [];
      for (const entry of entries) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) {
          files = files.concat(collectFiles(full));
        } else if (entry.endsWith(".tsx") || entry.endsWith(".ts")) {
          files.push(full);
        }
      }
      return files;
    };

    const files = targetDirs.flatMap(collectFiles);
    const emojiViolations: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      if (emojiRegex.test(content)) {
        emojiViolations.push(`${file} contains emoji`);
      }
    }
    expect(emojiViolations).toEqual([]);
  });

  test("visual guideline audit: tokens.css adheres to official Church Khata design system (#4F46E5 primary, #F9FAFB canvas, #FFFFFF card)", () => {
    const tokensPath = join(rootDir, "packages/ui/src/styles/tokens.css");
    expect(existsSync(tokensPath)).toBe(true);
    const content = readFileSync(tokensPath, "utf8");

    expect(content).toContain("--color-primary: #4F46E5;");
    expect(content).toContain("--bg-canvas: #F9FAFB;");
    expect(content).toContain("--bg-card: #FFFFFF;");
    expect(content).toContain("--background: #F9FAFB;");
    expect(content).toContain("--card: #FFFFFF;");
  });
});

