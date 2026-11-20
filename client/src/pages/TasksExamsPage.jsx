import { useState } from "react";
import { dateFromToday } from "../data/demoData.js";
import { usePlanner } from "../context/usePlanner.js";

const formatDate = (value) => new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(new Date(`${value}T12:00:00`));

export default function TasksExamsPage() {
  const { tasks, subjects, exams, addTask, updateTask, addExam } = usePlanner();
  const [taskForm, setTaskForm] = useState({ title: "", subjectId: subjects[0]?.id ?? "", dueDate: dateFromToday(1), priority: "Medium", estimatedMinutes: "60" });
  const [examForm, setExamForm] = useState({ title: "", subjectId: subjects[0]?.id ?? "", date: dateFromToday(7) });
  const [taskMessage, setTaskMessage] = useState("");
  const [examMessage, setExamMessage] = useState("");

  const submitTask = (event) => {
    event.preventDefault();
    if (!taskForm.title.trim() || !taskForm.subjectId || !taskForm.dueDate) { setTaskMessage("Complete the title, subject and deadline."); return; }
    const minutes = Number(taskForm.estimatedMinutes);
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 480) { setTaskMessage("Choose an estimate between 15 minutes and 8 hours."); return; }
    addTask({ ...taskForm, title: taskForm.title.trim(), estimatedMinutes: minutes, createdAt: new Date().toISOString() });
    setTaskForm((current) => ({ ...current, title: "" }));
    setTaskMessage("Task added to your planner.");
  };

  const submitExam = (event) => {
    event.preventDefault();
    if (!examForm.subjectId || !examForm.date) { setExamMessage("Choose a subject and exam date."); return; }
    const subject = subjects.find((entry) => entry.id === examForm.subjectId);
    addExam({ ...examForm, title: examForm.title.trim() || subject?.name || "Exam" });
    setExamForm((current) => ({ ...current, title: "" }));
    setExamMessage("Exam added to your upcoming list.");
  };

  const sortedTasks = [...tasks].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return <>
    <div className="page-heading"><div><h1>Tasks &amp; Exams</h1><p>Deadlines in view, priorities sorted.</p></div><button type="button" className="primary-button" onClick={() => document.getElementById("add-exam-title")?.focus()}>＋ Add Exam</button></div>
    <div className="tasks-layout">
      <section className="panel tasks-table-panel">
        <h2>📝 All Tasks <span className="count-badge">{tasks.length}</span></h2>
        <div className="table-scroll"><table className="tasks-table">
          <thead><tr><th>Task</th><th>Subject</th><th>Deadline</th><th>Priority</th><th>Est.</th><th>Status</th></tr></thead>
          <tbody>{sortedTasks.map((task) => <tr key={task.id}>
            <td><strong>{task.title}</strong></td>
            <td>{subjects.find((subject) => subject.id === task.subjectId)?.name ?? "—"}</td>
            <td>{formatDate(task.dueDate)}</td>
            <td><span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority}</span></td>
            <td>{task.estimatedMinutes >= 60 ? `${Math.floor(task.estimatedMinutes / 60)}h${task.estimatedMinutes % 60 ? ` ${task.estimatedMinutes % 60}m` : ""}` : `${task.estimatedMinutes}m`}</td>
            <td><select className={`status-select status-${task.status.toLowerCase().replace(" ", "-")}`} aria-label={`Status for ${task.title}`} value={task.status} onChange={(event) => updateTask(task.id, { status: event.target.value })}><option>Pending</option><option>In progress</option><option>Completed</option></select></td>
          </tr>)}</tbody>
        </table></div>
        {!tasks.length && <div className="empty-state"><strong>No tasks yet</strong><span>Add a task to start planning your week.</span></div>}
      </section>

      <aside className="task-forms">
        <section className="panel form-panel">
          <h2>✚ New Task</h2>
          <form onSubmit={submitTask}>
            <label>Title<input value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} placeholder="e.g. Revise Trees" maxLength={100} /></label>
            <div className="form-row"><label>Subject<select value={taskForm.subjectId} onChange={(event) => setTaskForm({ ...taskForm, subjectId: event.target.value })}><option value="">Choose subject</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label>Deadline<input type="date" min={dateFromToday()} value={taskForm.dueDate} onChange={(event) => setTaskForm({ ...taskForm, dueDate: event.target.value })} /></label></div>
            <div className="form-row"><label>Priority<select value={taskForm.priority} onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label><label>Duration (minutes)<input type="number" min="15" max="480" step="15" value={taskForm.estimatedMinutes} onChange={(event) => setTaskForm({ ...taskForm, estimatedMinutes: event.target.value })} /></label></div>
            {taskMessage && <p className="inline-message" role="status">{taskMessage}</p>}
            <button className="teal-button" type="submit">Add Task</button>
          </form>
        </section>

        <section className="panel form-panel exam-form-panel">
          <h2>🎯 Add Exam</h2>
          <form onSubmit={submitExam}>
            <label>Exam name<input id="add-exam-title" value={examForm.title} onChange={(event) => setExamForm({ ...examForm, title: event.target.value })} placeholder="e.g. DBMS Midterm" maxLength={80} /></label>
            <label>Subject<select value={examForm.subjectId} onChange={(event) => setExamForm({ ...examForm, subjectId: event.target.value })}><option value="">Choose subject</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label>
            <label>Exam date<input type="date" min={dateFromToday()} value={examForm.date} onChange={(event) => setExamForm({ ...examForm, date: event.target.value })} /></label>
            {examMessage && <p className="inline-message" role="status">{examMessage}</p>}
            <button className="primary-button" type="submit">Save Exam</button>
          </form>
          {exams.length > 0 && <p className="form-footnote">{exams.length} exam{exams.length === 1 ? "" : "s"} in your planner</p>}
        </section>
      </aside>
    </div>
  </>;
}
