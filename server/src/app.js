import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";

const app = express();

app.use(helmet());
app.use(express.json());

app.get("/api/health", (_request, response) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  response.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "unavailable",
    server: { status: "running" },
    database: {
      status: databaseConnected ? "connected" : "disconnected",
    },
  });
});

export default app;
