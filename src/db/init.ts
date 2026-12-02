import { pool } from "../config/db";
import { initSchema } from "./schema";

const run = async (): Promise<void> => {
  try {
    await initSchema();
    console.log("Database schema initialized");
  } finally {
    await pool.end();
  }
};

run().catch((error) => {
  console.error("Failed to initialize schema:", error);
  process.exit(1);
});
