import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "../config/database.js";
import { HttpError, isIsoDate, isUuid, requireOneOf, requireText } from "../utils/http.js";

const router = Router();
const priorities = ["Low", "Medium", "High"];
const statuses = ["Pending", "In progress", "Completed"];
const fields = {
  title: "title",
  subjectId: "subject_id",
  topicId: "topic_id",
  dueDate: "due_date",
  priority: "priority",
  estimatedMinutes: "estimated_minutes",
  status: "status",
};

function validateField(key, value) {
  if (key === "title") return requireText(value, "Task title", 160);
  if (key === "subjectId" || key === "topicId") {
    if (value === null || value === "") return null;
    if (!isUuid(value)) throw new HttpError(400, `${key} is invalid.`);
    return value;
  }
  if (key === "dueDate") {
    if (!isIsoDate(value)) throw new HttpError(400, "A valid deadline is required.");
    return value;
  }
  if (key === "priority") return requireOneOf(value, priorities, "Priority");
  if (key === "status") return requireOneOf(value, statuses, "Task status");
  if (key === "estimatedMinutes") {
    const minutes = Number(value);
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 480 || minutes % 15 !== 0) {
      throw new HttpError(400, "Estimated duration must be 15 to 480 minutes in 15-minute increments.");
    }
    return minutes;
  }
  return value;
}

const selectTask = "SELECT id, subject_id AS subjectId, topic_id AS topicId, title, due_date AS dueDate, priority, estimated_minutes AS estimatedMinutes, status, completed_at AS completedAt, created_at AS createdAt, updated_at AS updatedAt FROM tasks";

router.get("/", async (request, response) => {
  const [rows] = await getDatabasePool().execute(`${selectTask} WHERE user_id = ? ORDER BY due_date, created_at DESC`, [request.user.id]);
  response.json({ data: rows });
});

router.post("/", async (request, response) => {
  const body = request.body ?? {};
  const task = {
    id: randomUUID(),
    title: validateField("title", body.title),
    subjectId: validateField("subjectId", body.subjectId ?? null),
    topicId: validateField("topicId", body.topicId ?? null),
    dueDate: validateField("dueDate", body.dueDate),
    priority: validateField("priority", body.priority ?? "Medium"),
    estimatedMinutes: validateField("estimatedMinutes", body.estimatedMinutes ?? 60),
    status: validateField("status", body.status ?? "Pending"),
  };
  if (task.topicId && !task.subjectId) throw new HttpError(400, "A topic must belong to a selected subject.");
  await getDatabasePool().execute(
    "INSERT INTO tasks (id, user_id, subject_id, topic_id, title, due_date, priority, estimated_minutes, status, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, IF(? = 'Completed', CURRENT_TIMESTAMP(3), NULL))",
    [task.id, request.user.id, task.subjectId, task.topicId, task.title, task.dueDate, task.priority, task.estimatedMinutes, task.status, task.status],
  );
  response.status(201).json({ data: task });
});

router.put("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isUuid(id)) throw new HttpError(400, "Task ID is invalid.");
  const body = request.body ?? {};
  const keys = Object.keys(fields).filter((key) => Object.hasOwn(body, key));
  if (!keys.length) throw new HttpError(400, "Provide at least one task field to update.");
  const values = keys.map((key) => validateField(key, body[key]));
  const assignments = keys.map((key) => `${fields[key]} = ?`);
  const params = [...values];
  assignments.push("updated_at = CURRENT_TIMESTAMP(3)");
  if (Object.hasOwn(body, "status")) {
    assignments.push("completed_at = CASE WHEN ? = 'Completed' THEN COALESCE(completed_at, CURRENT_TIMESTAMP(3)) ELSE NULL END");
    params.push(body.status);
  }
  params.push(id, request.user.id);
  await getDatabasePool().execute(`UPDATE tasks SET ${assignments.join(", ")} WHERE id = ? AND user_id = ?`, params);
  const [rows] = await getDatabasePool().execute(`${selectTask} WHERE id = ? AND user_id = ?`, [id, request.user.id]);
  if (!rows.length) throw new HttpError(404, "Task not found.");
  response.json({ data: rows[0] });
});

router.delete("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isUuid(id)) throw new HttpError(400, "Task ID is invalid.");
  const [result] = await getDatabasePool().execute("DELETE FROM tasks WHERE id = ? AND user_id = ?", [id, request.user.id]);
  if (!result.affectedRows) throw new HttpError(404, "Task not found.");
  response.status(204).end();
});

export default router;
