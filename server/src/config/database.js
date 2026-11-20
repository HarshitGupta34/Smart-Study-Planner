import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)), override: false });

let pool;

export function getDatabasePool() {
  if (pool) return pool;

  const database = process.env.DB_NAME?.trim();
  const user = process.env.DB_USER?.trim();
  const host = process.env.DB_HOST?.trim();
  const configuredPort = process.env.DB_PORT?.trim();
  const password = process.env.DB_PASSWORD;
  if (!database || !user || !host || !configuredPort || password === undefined) {
    throw new Error("DB_HOST, DB_PORT, DB_NAME, DB_USER, and DB_PASSWORD must be configured in server/.env.");
  }

  const port = Number(configuredPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("DB_PORT must be a valid TCP port.");
  }

  pool = mysql.createPool({
    host,
    port,
    database,
    user,
    password,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: "Z",
    dateStrings: true,
  });

  return pool;
}

export async function connectToDatabase() {
  const connection = await getDatabasePool().getConnection();
  try {
    await connection.query("SELECT 1");
  } finally {
    connection.release();
  }
  return getDatabasePool();
}

export async function checkDatabaseConnection() {
  const connection = await getDatabasePool().getConnection();
  try {
    await connection.query("SELECT 1");
    return true;
  } finally {
    connection.release();
  }
}

export async function closeDatabasePool() {
  if (!pool) return;
  const activePool = pool;
  pool = undefined;
  await activePool.end();
}
