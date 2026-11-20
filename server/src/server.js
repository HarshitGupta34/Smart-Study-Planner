import app from "./app.js";
import { closeDatabasePool, connectToDatabase } from "./config/database.js";

const port = Number(process.env.PORT) || 5000;

try {
  await connectToDatabase();

  const server = app.listen(port, "127.0.0.1", () => {
    console.log(`Smart Study Planner API listening on port ${port}.`);
  });

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close(async () => {
      await closeDatabasePool();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  console.error(`Server startup failed (database/configuration code: ${error.code || "CONFIGURATION_ERROR"}). Check server/.env locally; connection values were not logged.`);
  await closeDatabasePool().catch(() => {});
  process.exitCode = 1;
}
