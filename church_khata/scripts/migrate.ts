import { runMigrations } from "../packages/db/src/migrate";

runMigrations()
  .then(() => {
    console.log("Database migrations finished successfully.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Database migrations script failed:", err);
    process.exit(1);
  });
