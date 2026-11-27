import { describe, expect, test } from "bun:test";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

describe("Workspace Integrity", () => {
  const rootDir = join(__dirname, "..");

  test("root package.json defines bun workspaces", () => {
    const pkgPath = join(rootDir, "package.json");
    expect(existsSync(pkgPath)).toBe(true);
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
    expect(pkg.workspaces).toEqual(["apps/*", "packages/*"]);
    expect(pkg.private).toBe(true);
  });

  test("turbo.json defines build and test pipelines", () => {
    const turboPath = join(rootDir, "turbo.json");
    expect(existsSync(turboPath)).toBe(true);
    const turbo = JSON.parse(readFileSync(turboPath, "utf8"));
    expect(turbo.tasks.build).toBeDefined();
    expect(turbo.tasks.test).toBeDefined();
  });

  test("tsconfig.base.json defines compiler options", () => {
    const tsconfigPath = join(rootDir, "tsconfig.base.json");
    expect(existsSync(tsconfigPath)).toBe(true);
    const tsconfig = JSON.parse(readFileSync(tsconfigPath, "utf8"));
    expect(tsconfig.compilerOptions.target).toBeDefined();
    expect(tsconfig.compilerOptions.moduleResolution).toBe("bundler");
  });
});

