import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getDatabasePool } from "../config/database.js";
import { databaseErrorMessage, databaseErrorStatus, HttpError, isUuid, requireOneOf, requireText } from "../utils/http.js";

const router = Router();
const difficulties = ["Easy", "Medium", "Hard"];
const topicStatuses = ["pending", "in-progress", "done"];

async function subjectExists(request, subjectId) {
  const [rows] = await getDatabasePool().execute("SELECT id FROM subjects WHERE id = ? AND user_id = ?", [subjectId, request.user.id]);
  return rows.length > 0;
}

router.get("/", async (request, response) => {
  const [subjects] = await getDatabasePool().execute(
    "SELECT id, name, difficulty FROM subjects WHERE user_id = ? ORDER BY name",
    [request.user.id],
  );
  const [topics] = await getDatabasePool().execute(
    "SELECT id, subject_id AS subjectId, title, status, sort_order AS position FROM topics WHERE user_id = ? ORDER BY subject_id, sort_order, title",
    [request.user.id],
  );
  const topicsBySubject = new Map();
  for (const topic of topics) {
    const list = topicsBySubject.get(topic.subjectId) ?? [];
    list.push(topic);
    topicsBySubject.set(topic.subjectId, list);
  }
  response.json({ data: subjects.map((subject) => ({ ...subject, topics: topicsBySubject.get(subject.id) ?? [] })) });
});

router.post("/", async (request, response) => {
  const name = requireText(request.body?.name, "Subject name", 100);
  const difficulty = requireOneOf(request.body?.difficulty ?? "Medium", difficulties, "Difficulty");
  const topicInput = request.body?.topics ?? [];
  if (!Array.isArray(topicInput) || topicInput.length > 50) throw new HttpError(400, "Topics must be a list of at most 50 items.");
  const topics = topicInput.map((item) => {
    const title = requireText(typeof item === "string" ? item : item?.title, "Topic title", 120);
    const status = typeof item === "string" ? "pending" : requireOneOf(item?.status ?? "pending", topicStatuses, "Topic status");
    return { id: randomUUID(), title, status };
  });

  const connection = await getDatabasePool().getConnection();
  const id = randomUUID();
  try {
    await connection.beginTransaction();
    await connection.execute("INSERT INTO subjects (id, user_id, name, difficulty) VALUES (?, ?, ?, ?)", [id, request.user.id, name, difficulty]);
    for (const [position, topic] of topics.entries()) {
      await connection.execute(
        "INSERT INTO topics (id, user_id, subject_id, title, status, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
        [topic.id, request.user.id, id, topic.title, topic.status, position],
      );
    }
    await connection.commit();
    response.status(201).json({ data: { id, name, difficulty, topics: topics.map(({ id: topicId, title, status }, position) => ({ id: topicId, subjectId: id, title, status, position })) } });
  } catch (error) {
    await connection.rollback();
    response.status(databaseErrorStatus(error)).json({ error: databaseErrorMessage(error, "Could not create subject.") });
  } finally {
    connection.release();
  }
});

router.put("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isUuid(id)) throw new HttpError(400, "Subject ID is invalid.");
  const name = request.body?.name === undefined ? null : requireText(request.body.name, "Subject name", 100);
  const difficulty = request.body?.difficulty === undefined ? null : requireOneOf(request.body.difficulty, difficulties, "Difficulty");
  if (name === null && difficulty === null) throw new HttpError(400, "Provide a subject name or difficulty to update.");
  const [result] = await getDatabasePool().execute(
    "UPDATE subjects SET name = COALESCE(?, name), difficulty = COALESCE(?, difficulty), updated_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND user_id = ?",
    [name, difficulty, id, request.user.id],
  );
  if (!result.affectedRows && !(await subjectExists(request, id))) throw new HttpError(404, "Subject not found.");
  const [rows] = await getDatabasePool().execute("SELECT id, name, difficulty FROM subjects WHERE id = ? AND user_id = ?", [id, request.user.id]);
  response.json({ data: rows[0] });
});

router.delete("/:id", async (request, response) => {
  const { id } = request.params;
  if (!isUuid(id)) throw new HttpError(400, "Subject ID is invalid.");
  const [result] = await getDatabasePool().execute("DELETE FROM subjects WHERE id = ? AND user_id = ?", [id, request.user.id]);
  if (!result.affectedRows) throw new HttpError(404, "Subject not found.");
  response.status(204).end();
});

router.get("/:subjectId/topics", async (request, response) => {
  const { subjectId } = request.params;
  if (!isUuid(subjectId)) throw new HttpError(400, "Subject ID is invalid.");
  if (!(await subjectExists(request, subjectId))) throw new HttpError(404, "Subject not found.");
  const [rows] = await getDatabasePool().execute(
    "SELECT id, subject_id AS subjectId, title, status, sort_order AS position FROM topics WHERE user_id = ? AND subject_id = ? ORDER BY sort_order, title",
    [request.user.id, subjectId],
  );
  response.json({ data: rows });
});

router.post("/:subjectId/topics", async (request, response) => {
  const { subjectId } = request.params;
  if (!isUuid(subjectId)) throw new HttpError(400, "Subject ID is invalid.");
  if (!(await subjectExists(request, subjectId))) throw new HttpError(404, "Subject not found.");
  const title = requireText(request.body?.title, "Topic title", 120);
  const status = requireOneOf(request.body?.status ?? "pending", topicStatuses, "Topic status");
  const [positionRows] = await getDatabasePool().execute("SELECT COALESCE(MAX(sort_order), -1) + 1 AS position FROM topics WHERE user_id = ? AND subject_id = ?", [request.user.id, subjectId]);
  const topic = { id: randomUUID(), subjectId, title, status, position: positionRows[0].position };
  await getDatabasePool().execute(
    "INSERT INTO topics (id, user_id, subject_id, title, status, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
    [topic.id, request.user.id, subjectId, title, status, topic.position],
  );
  response.status(201).json({ data: topic });
});

router.put("/:subjectId/topics/:topicId", async (request, response) => {
  const { subjectId, topicId } = request.params;
  if (!isUuid(subjectId) || !isUuid(topicId)) throw new HttpError(400, "Topic or subject ID is invalid.");
  const title = request.body?.title === undefined ? null : requireText(request.body.title, "Topic title", 120);
  const status = request.body?.status === undefined ? null : requireOneOf(request.body.status, topicStatuses, "Topic status");
  if (title === null && status === null) throw new HttpError(400, "Provide a topic title or status to update.");
  const [result] = await getDatabasePool().execute(
    "UPDATE topics SET title = COALESCE(?, title), status = COALESCE(?, status), updated_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND subject_id = ? AND user_id = ?",
    [title, status, topicId, subjectId, request.user.id],
  );
  if (!result.affectedRows) {
    const [existing] = await getDatabasePool().execute("SELECT id FROM topics WHERE id = ? AND subject_id = ? AND user_id = ?", [topicId, subjectId, request.user.id]);
    if (!existing.length) throw new HttpError(404, "Topic not found.");
  }
  const [rows] = await getDatabasePool().execute("SELECT id, subject_id AS subjectId, title, status, sort_order AS position FROM topics WHERE id = ? AND subject_id = ? AND user_id = ?", [topicId, subjectId, request.user.id]);
  response.json({ data: rows[0] });
});

router.delete("/:subjectId/topics/:topicId", async (request, response) => {
  const { subjectId, topicId } = request.params;
  if (!isUuid(subjectId) || !isUuid(topicId)) throw new HttpError(400, "Topic or subject ID is invalid.");
  const [result] = await getDatabasePool().execute("DELETE FROM topics WHERE id = ? AND subject_id = ? AND user_id = ?", [topicId, subjectId, request.user.id]);
  if (!result.affectedRows) throw new HttpError(404, "Topic not found.");
  response.status(204).end();
});

export default router;
