import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "../config/database.js";
import { HttpError, isIsoDate, isUuid } from "../utils/http.js";

const router = Router();
const defaultHours = [0, 0, 0, 0, 0, 0, 0];
const selectSession = "SELECT id, task_id AS taskId, subject_id AS subjectId, title, DATE_FORMAT(scheduled_start, '%Y-%m-%d') AS date, HOUR(scheduled_start) * 60 + MINUTE(scheduled_start) AS startMinute, duration_minutes AS durationMinutes, actual_minutes AS actualMinutes, status, source, completed_at AS completedAt FROM study_sessions";

router.get("/availability", async (request, response) => {
  const [rows] = await getDatabasePool().execute("SELECT weekday AS day, available_minutes AS availableMinutes FROM availability WHERE user_id = ? ORDER BY weekday", [request.user.id]);
  const byDay = new Map(rows.map((row) => [row.day, row.availableMinutes]));
  response.json({ data: defaultHours.map((hours, day) => ({ day, hours: (byDay.get(day) ?? hours * 60) / 60 })) });
});

router.put("/availability/:day", async (request, response) => {
  const day = Number(request.params.day);
  const hours = Number(request.body?.hours);
  if (!Number.isInteger(day) || day < 0 || day > 6) throw new HttpError(400, "Weekday must be between 0 and 6.");
  if (!Number.isFinite(hours) || hours < 0 || hours > 24 || Math.round(hours * 4) !== hours * 4) {
    throw new HttpError(400, "Available hours must be between 0 and 24 in quarter-hour increments.");
  }
  const minutes = Math.round(hours * 60);
  await getDatabasePool().execute(
    "INSERT INTO availability (user_id, weekday, available_minutes) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE available_minutes = VALUES(available_minutes), updated_at = CURRENT_TIMESTAMP(3)",
    [request.user.id, day, minutes],
  );
  response.json({ data: { day, hours } });
});

router.delete("/availability/:day", async (request, response) => {
  const day = Number(request.params.day);
  if (!Number.isInteger(day) || day < 0 || day > 6) throw new HttpError(400, "Weekday must be between 0 and 6.");
  await getDatabasePool().execute("DELETE FROM availability WHERE user_id = ? AND weekday = ?", [request.user.id, day]);
  response.status(204).end();
});

router.get("/study-sessions", async (request, response) => {
  const [rows] = await getDatabasePool().execute(`${selectSession} WHERE user_id = ? ORDER BY scheduled_start`, [request.user.id]);
  response.json({ data: rows });
});

router.post("/study-sessions/generate", async (request, response) => {
  const sessions = request.body?.sessions;
  if (!Array.isArray(sessions) || sessions.length > 200) throw new HttpError(400, "Sessions must be a list of at most 200 items.");
  const normalized = sessions.map((session) => {
    if (!isIsoDate(session?.date)) throw new HttpError(400, "Each session needs a valid date.");
    const startMinute = Number(session.startMinute);
    const durationMinutes = Number(session.durationMinutes);
    if (!Number.isInteger(startMinute) || startMinute < 0 || startMinute > 1439) throw new HttpError(400, "Session start time is invalid.");
    if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 90) throw new HttpError(400, "Session duration must be between 1 and 90 minutes.");
    if (session.subjectId !== null && session.subjectId !== undefined && !isUuid(session.subjectId)) throw new HttpError(400, "Session subject ID is invalid.");
    if (session.taskId !== null && session.taskId !== undefined && !isUuid(session.taskId)) throw new HttpError(400, "Session task ID is invalid.");
    const title = typeof session.title === "string" ? session.title.trim().slice(0, 160) : "Study session";
    return { id: randomUUID(), date: session.date, startMinute, durationMinutes, subjectId: session.subjectId ?? null, taskId: session.taskId ?? null, title: title || "Study session" };
  });

  const connection = await getDatabasePool().getConnection();
  try {
    await connection.beginTransaction();
    // Retain old plans for review rather than deleting user data.
    await connection.execute("UPDATE study_sessions SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP(3) WHERE user_id = ? AND status = 'planned' AND source = 'generated'", [request.user.id]);
    for (const session of normalized) {
      const scheduledStart = `${session.date} ${String(Math.floor(session.startMinute / 60)).padStart(2, "0")}:${String(session.startMinute % 60).padStart(2, "0")}:00`;
      await connection.execute(
        "INSERT INTO study_sessions (id, user_id, task_id, subject_id, title, scheduled_start, duration_minutes, status, source) VALUES (?, ?, ?, ?, ?, ?, ?, 'planned', 'generated')",
        [session.id, request.user.id, session.taskId, session.subjectId, session.title, scheduledStart, session.durationMinutes],
      );
    }
    await connection.commit();
    const [rows] = await getDatabasePool().execute(`${selectSession} WHERE user_id = ? AND source = 'generated' AND status <> 'cancelled' ORDER BY scheduled_start`, [request.user.id]);
    response.status(201).json({ data: rows });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});

router.put("/study-sessions/:id", async (request, response) => {
  const { id } = request.params;
  const status = request.body?.status;
  if (!isUuid(id)) throw new HttpError(400, "Study session ID is invalid.");
  if (!["planned", "completed"].includes(status)) throw new HttpError(400, "Study session status is invalid.");
  const [result] = await getDatabasePool().execute(
    "UPDATE study_sessions SET status = ?, completed_at = IF(? = 'completed', COALESCE(completed_at, CURRENT_TIMESTAMP(3)), NULL), actual_minutes = IF(? = 'completed', COALESCE(actual_minutes, duration_minutes), NULL), updated_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND user_id = ?",
    [status, status, status, id, request.user.id],
  );
  if (!result.affectedRows) {
    const [rows] = await getDatabasePool().execute("SELECT id FROM study_sessions WHERE id = ? AND user_id = ?", [id, request.user.id]);
    if (!rows.length) throw new HttpError(404, "Study session not found.");
  }
  const [rows] = await getDatabasePool().execute(`${selectSession} WHERE id = ? AND user_id = ?`, [id, request.user.id]);
  response.json({ data: rows[0] });
});

router.delete("/study-sessions/:id", async (request, response) => {
  const { id } = request.params;
  if (!isUuid(id)) throw new HttpError(400, "Study session ID is invalid.");
  const [result] = await getDatabasePool().execute(
    "DELETE FROM study_sessions WHERE id = ? AND user_id = ? AND source = 'generated' AND status IN ('planned', 'cancelled')",
    [id, request.user.id],
  );
  if (!result.affectedRows) {
    const [rows] = await getDatabasePool().execute("SELECT status FROM study_sessions WHERE id = ? AND user_id = ?", [id, request.user.id]);
    if (!rows.length) throw new HttpError(404, "Study session not found.");
    throw new HttpError(409, "Completed study history is kept and cannot be deleted.");
  }
  response.status(204).end();
});

export default router;
