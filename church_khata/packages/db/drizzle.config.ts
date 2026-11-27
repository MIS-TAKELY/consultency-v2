import { defineConfig } from "drizzle-kit";
import * as fs from "node:fs";
import * as path from "node:path";

function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const candidateDirs = [
    process.cwd(),
    path.resolve(process.cwd(), "apps/api"),
    path.resolve(process.cwd(), "packages/db"),
    path.resolve(__dirname, ".."),
    path.resolve(__dirname, "../../apps/api"),
  ];

  for (const dir of candidateDirs) {
    const envFile = path.resolve(dir, ".env");
    if (fs.existsSync(envFile)) {
      try {
        const content = fs.readFileSync(envFile, "utf-8");
        const match = content.match(/^DATABASE_URL=(.+)$/m);
        if (match) {
          const val = match[1].trim().replace(/^["']|["']$/g, "");
          if (val) return val;
        }
      } catch {
        // ignore
      }
    }
  }

  return "postgresql://postgres:postgres@localhost:5432/church_khata";
}

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: getDatabaseUrl(),
  },
});


