import { randomUUID } from "node:crypto";
import { closeDatabasePool, connectToDatabase, getDatabasePool } from "../src/config/database.js";

const email = "demo@smartstudy.edu";
const displayName = "Harshit Gupta";
const subjects = [
  { id: "20000000-0000-4000-8000-000000000001", name: "Database Management Systems", difficulty: "Hard", topics: [["Relational Algebra", "done"], ["Normalization", "in-progress"], ["Transactions and ACID", "pending"], ["Indexing", "pending"]] },
  { id: "20000000-0000-4000-8000-000000000002", name: "Operating Systems", difficulty: "Hard", topics: [["Process Scheduling", "done"], ["Memory Management", "in-progress"], ["Deadlocks", "pending"], ["File Systems", "pending"]] },
  { id: "20000000-0000-4000-8000-000000000003", name: "Design & Analysis of Algorithms", difficulty: "Medium", topics: [["Asymptotic Analysis", "done"], ["Divide and Conquer", "done"], ["Greedy Algorithms", "in-progress"], ["Dynamic Programming", "pending"]] },
  { id: "20000000-0000-4000-8000-000000000004", name: "Object-Oriented Programming", difficulty: "Medium", topics: [["Inheritance", "done"], ["Polymorphism", "done"], ["Interfaces and Abstract Classes", "in-progress"], ["Design Patterns", "pending"]] },
];

function localDate(offsetDays = 0) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function uuid(prefix, index) {
  return `${prefix}-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

async function seed() {
  await connectToDatabase();
  const pool = getDatabasePool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      "INSERT INTO users (id, display_name, email_normalized, auth_mode) VALUES (?, ?, ?, 'demo') ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), auth_mode = 'demo', updated_at = CURRENT_TIMESTAMP(3)",
      [randomUUID(), displayName, email],
    );
    const [userRows] = await connection.execute("SELECT id FROM users WHERE email_normalized = ?", [email]);
    const userId = userRows[0].id;

    for (const [subjectIndex, subject] of subjects.entries()) {
      await connection.execute(
        "INSERT INTO subjects (id, user_id, name, difficulty) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name), difficulty = VALUES(difficulty), updated_at = CURRENT_TIMESTAMP(3)",
        [subject.id, userId, subject.name, subject.difficulty],
      );
      for (const [topicIndex, [title, status]] of subject.topics.entries()) {
        const topicId = uuid("21000000", subjectIndex * 10 + topicIndex + 1);
        await connection.execute(
          "INSERT INTO topics (id, user_id, subject_id, title, status, sort_order) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE title = VALUES(title), status = VALUES(status), sort_order = VALUES(sort_order), updated_at = CURRENT_TIMESTAMP(3)",
          [topicId, userId, subject.id, title, status, topicIndex],
        );
      }
    }

    const tasks = [
      ["22000000-0000-4000-8000-000000000001", 0, "Normalize the library schema", 2, "High", 90, "Pending"],
      ["22000000-0000-4000-8000-000000000002", 1, "Compare CPU scheduling algorithms", 4, "Medium", 60, "In progress"],
      ["22000000-0000-4000-8000-000000000003", 2, "Solve dynamic programming problems", 6, "High", 120, "Pending"],
      ["22000000-0000-4000-8000-000000000004", 3, "Refactor a class hierarchy", 8, "Low", 45, "Completed"],
      ["22000000-0000-4000-8000-000000000005", 0, "Review transaction isolation levels", 10, "Medium", 75, "Completed"],
      ["22000000-0000-4000-8000-000000000006", 1, "Prepare virtual memory notes", 12, "Low", 60, "In progress"],
    ];
    for (const [id, subjectIndex, title, dueOffset, priority, minutes, status] of tasks) {
      await connection.execute(
        "INSERT INTO tasks (id, user_id, subject_id, title, due_date, priority, estimated_minutes, status, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, IF(? = 'Completed', CURRENT_TIMESTAMP(3), NULL)) ON DUPLICATE KEY UPDATE subject_id = VALUES(subject_id), title = VALUES(title), due_date = VALUES(due_date), priority = VALUES(priority), estimated_minutes = VALUES(estimated_minutes), status = VALUES(status), completed_at = IF(VALUES(status) = 'Completed', COALESCE(completed_at, CURRENT_TIMESTAMP(3)), NULL), updated_at = CURRENT_TIMESTAMP(3)",
        [id, userId, subjects[subjectIndex].id, title, localDate(dueOffset), priority, minutes, status, status],
      );
    }

    const exams = [
      ["23000000-0000-4000-8000-000000000001", 0, "DBMS Midterm", 7],
      ["23000000-0000-4000-8000-000000000002", 1, "Operating Systems Quiz", 14],
      ["23000000-0000-4000-8000-000000000003", 2, "Algorithms Assessment", 21],
    ];
    for (const [id, subjectIndex, title, dateOffset] of exams) {
      await connection.execute(
        "INSERT INTO exams (id, user_id, subject_id, title, exam_date) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE subject_id = VALUES(subject_id), title = VALUES(title), exam_date = VALUES(exam_date), updated_at = CURRENT_TIMESTAMP(3)",
        [id, userId, subjects[subjectIndex].id, title, localDate(dateOffset)],
      );
    }

    const weeklyHours = [2, 2, 1.5, 2, 2.5, 3, 1.5];
    for (const [weekday, hours] of weeklyHours.entries()) {
      await connection.execute(
        "INSERT INTO availability (user_id, weekday, available_minutes) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE available_minutes = VALUES(available_minutes), updated_at = CURRENT_TIMESTAMP(3)",
        [userId, weekday, hours * 60],
      );
    }

    const sessions = [
      { id: "24000000-0000-4000-8000-000000000001", offset: -2, minute: 570, task: tasks[4][0], subject: 0, title: "Transaction isolation review", duration: 60, status: "completed" },
      { id: "24000000-0000-4000-8000-000000000002", offset: -1, minute: 600, task: tasks[3][0], subject: 3, title: "OOP design practice", duration: 45, status: "completed" },
      { id: "24000000-0000-4000-8000-000000000003", offset: 0, minute: 540, task: tasks[0][0], subject: 0, title: "Normalization practice", duration: 60, status: "completed" },
      { id: "24000000-0000-4000-8000-000000000004", offset: 0, minute: 660, task: tasks[1][0], subject: 1, title: "Scheduling algorithm notes", duration: 60, status: "planned" },
      { id: "24000000-0000-4000-8000-000000000005", offset: 1, minute: 570, task: tasks[2][0], subject: 2, title: "Dynamic programming set", duration: 90, status: "planned" },
      { id: "24000000-0000-4000-8000-000000000006", offset: 2, minute: 600, task: tasks[5][0], subject: 1, title: "Virtual memory review", duration: 60, status: "planned" },
    ];
    for (const session of sessions) {
      const date = localDate(session.offset);
      const scheduledStart = `${date} ${String(Math.floor(session.minute / 60)).padStart(2, "0")}:${String(session.minute % 60).padStart(2, "0")}:00`;
      await connection.execute(
        "INSERT INTO study_sessions (id, user_id, task_id, subject_id, title, scheduled_start, duration_minutes, actual_minutes, status, source, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, IF(? = 'completed', ?, NULL), ?, 'generated', IF(? = 'completed', CURRENT_TIMESTAMP(3), NULL)) ON DUPLICATE KEY UPDATE task_id = VALUES(task_id), subject_id = VALUES(subject_id), title = VALUES(title), scheduled_start = VALUES(scheduled_start), duration_minutes = VALUES(duration_minutes), actual_minutes = VALUES(actual_minutes), status = VALUES(status), source = 'generated', completed_at = IF(VALUES(status) = 'completed', COALESCE(completed_at, CURRENT_TIMESTAMP(3)), NULL), updated_at = CURRENT_TIMESTAMP(3)",
        [session.id, userId, session.task, subjects[session.subject].id, session.title, scheduledStart, session.duration, session.status, session.duration, session.status, session.status],
      );
    }

    await connection.commit();
    console.log("Presentation sample data seeded for demo@smartstudy.edu.");
  } catch (error) {
    await connection.rollback();
    console.error(`Presentation seed failed (${error.code || error.name || "DATABASE_ERROR"}).`);
    process.exitCode = 1;
  } finally {
    connection.release();
    await closeDatabasePool();
  }
}

await seed();
