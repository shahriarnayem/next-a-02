import app from "./app";
import { pool } from "./config/db";
import { env } from "./config/env";
import { initSchema } from "./db/schema";

const startServer = async (): Promise<void> => {
  try {
    await pool.query("SELECT 1");
    await initSchema();
    console.log("Connected to PostgreSQL");

    const server = app.listen(env.port, () => {
      console.log(`Server is running on port ${env.port}`);
    });

    const shutdown = async () => {
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
