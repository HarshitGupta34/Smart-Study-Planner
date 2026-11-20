import express from "express";
import helmet from "helmet";
import { checkDatabaseConnection } from "./config/database.js";
import authRouter from "./routes/auth.js";
import examsRouter from "./routes/exams.js";
import scheduleRouter from "./routes/schedule.js";
import subjectsRouter from "./routes/subjects.js";
import tasksRouter from "./routes/tasks.js";
import { resolveRequestUser } from "./middleware/resolveRequestUser.js";
import { databaseErrorMessage, databaseErrorStatus, HttpError } from "./utils/http.js";

const app = express();

app.use(helmet());
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", async (_request, response) => {
  try {
    await checkDatabaseConnection();
    response.json({ status: "ok", server: { status: "running" }, database: { status: "connected" } });
  } catch {
    response.status(503).json({ status: "unavailable", server: { status: "running" }, database: { status: "disconnected" } });
  }
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1", resolveRequestUser);
app.use("/api/v1/subjects", subjectsRouter);
app.use("/api/v1/tasks", tasksRouter);
app.use("/api/v1/exams", examsRouter);
app.use("/api/v1", scheduleRouter);

app.use((_request, response) => response.status(404).json({ error: "Endpoint not found." }));

app.use((error, _request, response, _next) => {
  if (response.headersSent) return;
  const status = error instanceof HttpError ? error.status : databaseErrorStatus(error);
  const message = error instanceof HttpError ? error.message : databaseErrorMessage(error, "The request could not be completed.");
  if (!(error instanceof HttpError)) console.error(`API request failed (${error?.code || error?.name || "UNKNOWN"}).`);
  response.status(status).json({ error: message });
});

export default app;
