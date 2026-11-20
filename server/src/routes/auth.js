import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "../config/database.js";
import { HttpError, requireText } from "../utils/http.js";

const router = Router();

router.post("/session", async (request, response) => {
  const email = requireText(request.body?.email, "Email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  const mode = request.body?.mode;
  if (!['login', 'register'].includes(mode)) throw new HttpError(400, "Session mode must be login or register.");
  const requestedName = request.body?.displayName;
  const displayName = mode === "register"
    ? requireText(requestedName, "Display name", 100)
    : email.split("@")[0].split(/[._-]/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ") || "Student";
  const pool = getDatabasePool();
  await pool.execute(
    "INSERT INTO users (id, display_name, email_normalized, auth_mode) VALUES (?, ?, ?, 'demo') ON DUPLICATE KEY UPDATE display_name = IF(? = 'register', VALUES(display_name), display_name), updated_at = CURRENT_TIMESTAMP(3)",
    [randomUUID(), displayName, email, mode],
  );
  const [rows] = await pool.execute("SELECT id, display_name AS displayName, email_normalized AS email FROM users WHERE email_normalized = ?", [email]);
  if (!rows.length) throw new HttpError(500, "Could not create a demo session.");
  response.status(200).json({ user: rows[0] });
});

export default router;
