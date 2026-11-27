import { seedTenant } from "../packages/db/src/seed";

seedTenant()
  .then(() => {
    console.log("Seed tenant script finished successfully.");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Seed tenant script failed:", err);
    process.exit(1);
  });

