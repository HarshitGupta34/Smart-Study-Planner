import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "../config/database.js";
import { HttpError, isIsoDate, isUuid } from "../utils/http.js";

const router = Router();
const defaultHours = [0, 0, 0, 0, 0, 0, 0];
const selectSession = "SELECT id, task_id AS taskId, subject_id AS subjectId, title, DATE_FORMAT(scheduled_start, '%Y-%m-%d') AS date, HOUR(scheduled_start) * 60 + MINUTE(scheduled_start) AS startMinute, duration_minutes AS durationMinutes, actual_minutes AS actualMinutes, rescheduled_from_id AS rescheduledFromId, status, source, completed_at AS completedAt FROM study_sessions";

const maxSessionMinutes = 90;
const breakMinutes = 15;
const firstStudyMinute = 9 * 60;
const lastStudyMinute = 21 * 60;
const rescheduleDays = 28;

function dateAfter(date, offset) {
  const day = new Date(`${date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
}

function mondayBasedWeekday(date) {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
}

function findStartMinute(day, durationMinutes) {
  let start = day.cursor;
  for (const interval of day.intervals) {
    if (start + durationMinutes <= interval.start) break;
    if (start < interval.end + breakMinutes) start = interval.end + breakMinutes;
  }
  return start + durationMinutes <= lastStudyMinute ? start : null;
}

function publicSession(row) {
  return {
    id: row.id,
    taskId: row.taskId,
    subjectId: row.subjectId,
    title: row.title,
    date: row.date,
    startMinute: Number(row.startMinute),
    durationMinutes: Number(row.durationMinutes),
    actualMinutes: row.actualMinutes === null ? null : Number(row.actualMinutes),
    rescheduledFromId: row.rescheduledFromId,
    status: row.status,
    source: row.source,
    completedAt: row.completedAt,
  };
}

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

router.patch("/schedule/sessions/:id", async (request, response) => {
  const { id } = request.params;
  const status = request.body?.status;
  if (!isUuid(id)) throw new HttpError(400, "Study session ID is invalid.");
  if (!["completed", "cancelled"].includes(status)) throw new HttpError(400, "Study session status must be completed or cancelled.");
  const connection = await getDatabasePool().getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      "SELECT duration_minutes AS durationMinutes, status FROM study_sessions WHERE id = ? AND user_id = ? FOR UPDATE",
      [id, request.user.id],
    );
    if (!rows.length) throw new HttpError(404, "Study session not found.");
    const current = rows[0];
    if ((current.status === "completed" && status === "cancelled") || (current.status === "cancelled" && status === "completed")) {
      throw new HttpError(409, "A completed or cancelled session cannot be changed to that status.");
    }
    let actualMinutes = null;
    if (status === "completed") {
      actualMinutes = request.body?.actualMinutes === undefined ? current.durationMinutes : Number(request.body.actualMinutes);
      if (!Number.isInteger(actualMinutes) || actualMinutes < 1 || actualMinutes > 1440) {
        throw new HttpError(400, "Actual study time must be between 1 and 1440 minutes.");
      }
    }
    await connection.execute(
      "UPDATE study_sessions SET status = ?, actual_minutes = ?, completed_at = IF(? = 'completed', CURRENT_TIMESTAMP(3), NULL), updated_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND user_id = ?",
      [status, actualMinutes, status, id, request.user.id],
    );
    await connection.commit();
    const [updated] = await getDatabasePool().execute(`${selectSession} WHERE id = ? AND user_id = ?`, [id, request.user.id]);
    response.json({ data: publicSession(updated[0]) });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});

router.post("/schedule/reschedule-missed", async (request, response) => {
  const pool = getDatabasePool();
  const connection = await pool.getConnection();
  let rescheduledCount = 0;
  let missedCount = 0;
  let unscheduledMinutes = 0;
  try {
    await connection.beginTransaction();
    const [overdue] = await connection.execute(
      "SELECT id, rescheduled_from_id AS rescheduledFromId FROM study_sessions WHERE user_id = ? AND status = 'planned' AND scheduled_start < CURRENT_TIMESTAMP(3) FOR UPDATE",
      [request.user.id],
    );
    if (overdue.length) {
      await connection.execute(
        "UPDATE study_sessions SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP(3) WHERE user_id = ? AND status = 'planned' AND scheduled_start < CURRENT_TIMESTAMP(3)",
        [request.user.id],
      );
    }
    const overdueRootIds = [...new Set(overdue.map((session) => session.rescheduledFromId ?? session.id))];
    const overdueClause = overdueRootIds.length ? ` OR s.id IN (${overdueRootIds.map(() => "?").join(",")})` : "";
    const [missed] = await connection.execute(
      `SELECT s.id, s.task_id AS taskId, s.subject_id AS subjectId, s.title, s.duration_minutes AS durationMinutes, s.actual_minutes AS actualMinutes, t.status AS taskStatus
       FROM study_sessions s
       LEFT JOIN tasks t ON t.id = s.task_id AND t.user_id = s.user_id
       WHERE s.user_id = ? AND s.status = 'cancelled' AND s.rescheduled_from_id IS NULL
         AND ((s.task_id IS NOT NULL AND (t.status IS NULL OR t.status <> 'Completed'))${overdueClause})
       FOR UPDATE`,
      [request.user.id, ...overdueRootIds],
    );

    const [clockRows] = await connection.query(
      "SELECT DATE_FORMAT(CURRENT_DATE(), '%Y-%m-%d') AS today, HOUR(CURRENT_TIME()) * 60 + MINUTE(CURRENT_TIME()) AS currentMinute",
    );
    const today = clockRows[0].today;
    const currentMinute = Number(clockRows[0].currentMinute);
    const horizon = dateAfter(today, rescheduleDays - 1);
    const [availabilityRows] = await connection.execute(
      "SELECT weekday, available_minutes AS availableMinutes FROM availability WHERE user_id = ?",
      [request.user.id],
    );
    const availability = new Map(availabilityRows.map((row) => [Number(row.weekday), Number(row.availableMinutes)]));
    const days = new Map();
    for (let offset = 0; offset < rescheduleDays; offset += 1) {
      const date = dateAfter(today, offset);
      days.set(date, {
        date,
        limit: availability.get(mondayBasedWeekday(date)) ?? 0,
        used: 0,
        cursor: offset === 0 ? Math.max(firstStudyMinute, currentMinute + breakMinutes) : firstStudyMinute,
        intervals: [],
      });
    }
    const [existing] = await connection.execute(
      `SELECT DATE_FORMAT(scheduled_start, '%Y-%m-%d') AS date,
              HOUR(scheduled_start) * 60 + MINUTE(scheduled_start) AS startMinute,
              duration_minutes AS durationMinutes, actual_minutes AS actualMinutes, status
       FROM study_sessions
       WHERE user_id = ? AND status IN ('planned', 'completed')
         AND scheduled_start >= CURRENT_DATE() AND scheduled_start < DATE_ADD(CURRENT_DATE(), INTERVAL ? DAY)
       ORDER BY scheduled_start`,
      [request.user.id, rescheduleDays],
    );
    for (const session of existing) {
      const day = days.get(session.date);
      if (!day) continue;
      const start = Number(session.startMinute);
      const duration = Number(session.durationMinutes);
      day.intervals.push({ start, end: start + duration });
      day.used += session.status === "completed" ? Number(session.actualMinutes ?? duration) : duration;
    }

    for (const session of missed) {
      if (session.taskStatus === "Completed") continue;
      const originalMinutes = Number(session.durationMinutes);
      const alreadyRescheduled = Number((await connection.execute(
        "SELECT COALESCE(SUM(CASE WHEN status = 'completed' THEN COALESCE(actual_minutes, duration_minutes) WHEN status = 'planned' THEN duration_minutes ELSE 0 END), 0) AS minutes FROM study_sessions WHERE user_id = ? AND rescheduled_from_id = ?",
        [request.user.id, session.id],
      ))[0][0].minutes);
      let remaining = Math.max(0, originalMinutes - Number(session.actualMinutes ?? 0) - alreadyRescheduled);
      if (remaining <= 0) continue;
      missedCount += 1;
      let createdForSession = false;
      for (const day of days.values()) {
        while (remaining > 0 && day.used < day.limit) {
          const durationMinutes = Math.min(maxSessionMinutes, remaining, day.limit - day.used);
          const startMinute = findStartMinute(day, durationMinutes);
          if (startMinute === null) break;
          const id = randomUUID();
          const scheduledStart = `${day.date} ${String(Math.floor(startMinute / 60)).padStart(2, "0")}:${String(startMinute % 60).padStart(2, "0")}:00`;
          await connection.execute(
            "INSERT INTO study_sessions (id, user_id, task_id, subject_id, title, scheduled_start, duration_minutes, status, source, rescheduled_from_id) VALUES (?, ?, ?, ?, ?, ?, ?, 'planned', 'generated', ?)",
            [id, request.user.id, session.taskId, session.subjectId, session.title, scheduledStart, durationMinutes, session.id],
          );
          day.intervals.push({ start: startMinute, end: startMinute + durationMinutes });
          day.intervals.sort((a, b) => a.start - b.start);
          day.cursor = startMinute + durationMinutes + breakMinutes;
          day.used += durationMinutes;
          remaining -= durationMinutes;
          createdForSession = true;
        }
        if (!remaining) break;
      }
      if (createdForSession) rescheduledCount += 1;
      unscheduledMinutes += remaining;
    }
    await connection.commit();
    const [rows] = await pool.execute(`${selectSession} WHERE user_id = ? ORDER BY scheduled_start`, [request.user.id]);
    response.json({ data: { rescheduledCount, missedCount, unscheduledMinutes, sessions: rows.map(publicSession) } });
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
