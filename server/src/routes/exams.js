import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "../config/database.js";
import { HttpError, isIsoDate, isUuid, requireText } from "../utils/http.js";

const router = Router();
const selectExam = "SELECT id, subject_id AS subjectId, title, exam_date AS date, created_at AS createdAt, updated_at AS updatedAt FROM exams";

function validateExam(body, partial = false) {
  const exam = {};
  if (!partial || Object.hasOwn(body, "subjectId")) {
    const subjectId = body.subjectId;
    if (!isUuid(subjectId)) throw new HttpError(400, "A valid subject is required.");
    exam.subjectId = subjectId;
  }
  if (!partial || Object.hasOwn(body, "title")) exam.title = requireText(body.title, "Exam name", 120);
  if (!partial || Object.hasOwn(body, "date")) {
    if (!isIsoDate(body.date)) throw new HttpError(400, "A valid exam date is required.");
    exam.date = body.date;
  }
  return exam;
}

router.get("/", async (request, response) => {
  const [rows] = await getDatabasePool().execute(`${selectExam} WHERE user_id = ? ORDER BY exam_date, title`, [request.user.id]);
  response.json({ data: rows });
});

router.post("/", async (request, response) => {
  const exam = validateExam(request.body ?? {});
  const id = randomUUID();
  await getDatabasePool().execute("INSERT INTO exams (id, user_id, subject_id, title, exam_date) VALUES (?, ?, ?, ?, ?)", [id, request.user.id, exam.subjectId, exam.title, exam.date]);
  response.status(201).json({ data: { id, ...exam } });
});

router.put("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isUuid(id)) throw new HttpError(400, "Exam ID is invalid.");
  const exam = validateExam(request.body ?? {}, true);
  const keys = Object.keys(exam);
  if (!keys.length) throw new HttpError(400, "Provide an exam field to update.");
  const columns = { subjectId: "subject_id", title: "title", date: "exam_date" };
  const assignments = keys.map((key) => `${columns[key]} = ?`);
  assignments.push("updated_at = CURRENT_TIMESTAMP(3)");
  const values = keys.map((key) => exam[key]);
  await getDatabasePool().execute(`UPDATE exams SET ${assignments.join(", ")} WHERE id = ? AND user_id = ?`, [...values, id, request.user.id]);
  const [rows] = await getDatabasePool().execute(`${selectExam} WHERE id = ? AND user_id = ?`, [id, request.user.id]);
  if (!rows.length) throw new HttpError(404, "Exam not found.");
  response.json({ data: rows[0] });
});

router.delete("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isUuid(id)) throw new HttpError(400, "Exam ID is invalid.");
  const [result] = await getDatabasePool().execute("DELETE FROM exams WHERE id = ? AND user_id = ?", [id, request.user.id]);
  if (!result.affectedRows) throw new HttpError(404, "Exam not found.");
  response.status(204).end();
});

export default router;
