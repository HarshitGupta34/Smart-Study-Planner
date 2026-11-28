import { Router } from "express";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { getDatabasePool } from "../config/database.js";
import { createAuthToken } from "../config/jwt.js";
import { HttpError, requireText } from "../utils/http.js";

const router = Router();
const saltRounds = 10;
const invalidCredentials = () => new HttpError(401, "Invalid email or password");

function validatedEmail(value) {
  const email = requireText(value, "Email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  return email;
}

function validatedPassword(value, { minimum = 8 } = {}) {
  if (typeof value !== "string" || value.length < minimum || Buffer.byteLength(value, "utf8") > 72) {
    throw new HttpError(400, minimum === 8
      ? "Password must be at least 8 characters and no more than 72 UTF-8 bytes."
      : "Password is required and must be no more than 72 UTF-8 bytes.");
  }
  return value;
}

function publicUser(row) {
  return { id: row.id, displayName: row.displayName, email: row.email };
}

router.post("/register", async (request, response) => {
  const displayName = requireText(request.body?.displayName, "Display name", 100);
  const email = validatedEmail(request.body?.email);
  const password = validatedPassword(request.body?.password);
  const id = randomUUID();
  const passwordHash = await bcrypt.hash(password, saltRounds);
  try {
    await getDatabasePool().execute(
      "INSERT INTO users (id, display_name, email_normalized, password_hash, auth_mode) VALUES (?, ?, ?, ?, 'password')",
      [id, displayName, email, passwordHash],
    );
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") throw new HttpError(409, "An account with this email already exists.");
    throw error;
  }
  const user = { id, displayName, email };
  response.status(201).json({ token: createAuthToken(id), user });
});

router.post("/login", async (request, response) => {
  const email = validatedEmail(request.body?.email);
  const password = validatedPassword(request.body?.password, { minimum: 1 });
  const [rows] = await getDatabasePool().execute(
    "SELECT id, display_name AS displayName, email_normalized AS email, password_hash AS passwordHash, auth_mode AS authMode FROM users WHERE email_normalized = ? LIMIT 1",
    [email],
  );
  const row = rows[0];
  if (!row || (row.authMode !== "demo" && !(row.authMode === "password" && row.passwordHash && await bcrypt.compare(password, row.passwordHash)))) {
    throw invalidCredentials();
  }
  const user = publicUser(row);
  response.status(200).json({ token: createAuthToken(user.id), user });
});

// Compatibility endpoint for older local demo clients. Password accounts must use /login.
router.post("/session", async (request, response) => {
  const email = validatedEmail(request.body?.email);
  const mode = request.body?.mode;
  if (!["login", "register"].includes(mode)) throw new HttpError(400, "Session mode must be login or register.");
  const displayName = mode === "register"
    ? requireText(request.body?.displayName, "Display name", 100)
    : email.split("@")[0].split(/[._-]/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ") || "Student";
  if (mode === "register") {
    try {
      await getDatabasePool().execute(
        "INSERT INTO users (id, display_name, email_normalized, auth_mode) VALUES (?, ?, ?, 'demo')",
        [randomUUID(), displayName, email],
      );
    } catch (error) {
      if (error?.code === "ER_DUP_ENTRY") throw new HttpError(409, "An account with this email already exists.");
      throw error;
    }
  }
  const [rows] = await getDatabasePool().execute(
    "SELECT id, display_name AS displayName, email_normalized AS email, auth_mode AS authMode FROM users WHERE email_normalized = ? LIMIT 1",
    [email],
  );
  if (!rows[0] || rows[0].authMode !== "demo") throw invalidCredentials();
  response.json({ user: publicUser(rows[0]) });
});

export default router;
