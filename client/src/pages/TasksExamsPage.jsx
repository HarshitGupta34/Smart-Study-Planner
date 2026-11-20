import { useState } from "react";
import { dateFromToday } from "../data/demoData.js";
import { usePlanner } from "../context/usePlanner.js";

const formatDate = (value) => new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(new Date(`${value}T12:00:00`));
const emptyTask = (subjectId = "") => ({ title: "", subjectId, dueDate: dateFromToday(1), priority: "Medium", estimatedMinutes: "60" });
const emptyExam = (subjectId = "") => ({ title: "", subjectId, date: dateFromToday(7) });

export default function TasksExamsPage() {
  const { tasks, subjects, exams, addTask, updateTask, deleteTask, addExam, updateExam, deleteExam, loading } = usePlanner();
  const [taskForm, setTaskForm] = useState(() => emptyTask(subjects[0]?.id ?? ""));
  const [examForm, setExamForm] = useState(() => emptyExam(subjects[0]?.id ?? ""));
  const [editingTaskId, setEditingTaskId] = useState("");
  const [editingExamId, setEditingExamId] = useState("");
  const [taskMessage, setTaskMessage] = useState("");
  const [examMessage, setExamMessage] = useState("");

  const submitTask = async (event) => {
    event.preventDefault(); setTaskMessage("");
    const minutes = Number(taskForm.estimatedMinutes);
    if (!taskForm.title.trim() || !taskForm.dueDate) { setTaskMessage("Complete the task title and deadline."); return; }
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 480 || minutes % 15 !== 0) { setTaskMessage("Choose an estimate from 15 to 480 minutes in 15-minute increments."); return; }
    try {
      const data = { ...taskForm, title: taskForm.title.trim(), subjectId: taskForm.subjectId || null, estimatedMinutes: minutes };
      if (editingTaskId) { await updateTask(editingTaskId, data); setTaskMessage("Task updated in MySQL."); }
      else { await addTask(data); setTaskMessage("Task saved to MySQL."); }
      setTaskForm(emptyTask(subjects[0]?.id ?? "")); setEditingTaskId("");
    } catch (requestError) { setTaskMessage(requestError.message); }
  };

  const startTaskEdit = (task) => {
    setEditingTaskId(task.id);
    setTaskForm({ title: task.title, subjectId: task.subjectId ?? "", dueDate: task.dueDate, priority: task.priority, estimatedMinutes: String(task.estimatedMinutes) });
    setTaskMessage(""); document.getElementById("task-title")?.focus();
  };

  const removeTask = async (task) => {
    if (!window.confirm(`Delete task “${task.title}”? Study history linked to it will prevent deletion.`)) return;
    try { await deleteTask(task.id); setTaskMessage("Task deleted from MySQL."); if (editingTaskId === task.id) { setEditingTaskId(""); setTaskForm(emptyTask(subjects[0]?.id ?? "")); } }
    catch (requestError) { setTaskMessage(requestError.message); }
  };

  const changeTaskStatus = async (task, status) => {
    try { await updateTask(task.id, { status }); }
    catch (requestError) { setTaskMessage(requestError.message); }
  };

  const submitExam = async (event) => {
    event.preventDefault(); setExamMessage("");
    if (!examForm.subjectId || !examForm.date) { setExamMessage("Choose a subject and exam date."); return; }
    try {
      const subject = subjects.find((entry) => entry.id === examForm.subjectId);
      const data = { ...examForm, title: examForm.title.trim() || subject?.name || "Exam" };
      if (editingExamId) { await updateExam(editingExamId, data); setExamMessage("Exam updated in MySQL."); }
      else { await addExam(data); setExamMessage("Exam saved to MySQL."); }
      setExamForm(emptyExam(subjects[0]?.id ?? "")); setEditingExamId("");
    } catch (requestError) { setExamMessage(requestError.message); }
  };

  const startExamEdit = (exam) => {
    setEditingExamId(exam.id); setExamForm({ title: exam.title, subjectId: exam.subjectId, date: exam.date }); setExamMessage("");
    document.getElementById("exam-title")?.focus();
  };

  const removeExam = async (exam) => {
    if (!window.confirm(`Delete exam “${exam.title}”?`)) return;
    try { await deleteExam(exam.id); setExamMessage("Exam deleted from MySQL."); if (editingExamId === exam.id) { setEditingExamId(""); setExamForm(emptyExam(subjects[0]?.id ?? "")); } }
    catch (requestError) { setExamMessage(requestError.message); }
  };

  const sortedTasks = [...tasks].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const sortedExams = [...exams].sort((a, b) => a.date.localeCompare(b.date));

  return <>
    <div className="page-heading"><div><h1>Tasks &amp; Exams</h1><p>Deadlines in view, priorities sorted.</p></div><button type="button" className="primary-button" onClick={() => document.getElementById("exam-title")?.focus()}>+ Add Exam</button></div>
    <div className="tasks-layout">
      <section className="panel tasks-table-panel">
        <h2>All Tasks <span className="count-badge">{tasks.length}</span></h2>
        {tasks.length ? <div className="table-scroll"><table className="tasks-table">
          <thead><tr><th>Task</th><th>Subject</th><th>Deadline</th><th>Priority</th><th>Est.</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{sortedTasks.map((task) => <tr key={task.id}>
            <td><strong>{task.title}</strong></td>
            <td>{subjects.find((subject) => subject.id === task.subjectId)?.name ?? "—"}</td>
            <td>{formatDate(task.dueDate)}</td>
            <td><span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority}</span></td>
            <td>{task.estimatedMinutes >= 60 ? `${Math.floor(task.estimatedMinutes / 60)}h${task.estimatedMinutes % 60 ? ` ${task.estimatedMinutes % 60}m` : ""}` : `${task.estimatedMinutes}m`}</td>
            <td><select className={`status-select status-${task.status.toLowerCase().replace(" ", "-")}`} aria-label={`Status for ${task.title}`} value={task.status} onChange={(event) => changeTaskStatus(task, event.target.value)}><option>Pending</option><option>In progress</option><option>Completed</option></select></td>
            <td><div className="inline-actions"><button type="button" className="quiet-button" onClick={() => startTaskEdit(task)}>Edit</button><button type="button" className="icon-danger" aria-label={`Delete ${task.title}`} onClick={() => removeTask(task)}>×</button></div></td>
          </tr>)}</tbody>
        </table></div> : <div className="empty-state"><strong>No tasks in MySQL yet.</strong><span>Add a task to start planning your week.</span></div>}
        {taskMessage && <p className="inline-message" role="status">{taskMessage}</p>}
      </section>

      <aside className="task-forms">
        <section className="panel form-panel">
          <h2>{editingTaskId ? "Edit Task" : "+ New Task"}</h2>
          <form onSubmit={submitTask}>
            <label>Title<input id="task-title" value={taskForm.title} onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })} placeholder="e.g. Revise Trees" maxLength={160} /></label>
            <div className="form-row"><label>Subject<select value={taskForm.subjectId} onChange={(event) => setTaskForm({ ...taskForm, subjectId: event.target.value })}><option value="">No subject</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label><label>Deadline<input type="date" min={dateFromToday()} value={taskForm.dueDate} onChange={(event) => setTaskForm({ ...taskForm, dueDate: event.target.value })} /></label></div>
            <div className="form-row"><label>Priority<select value={taskForm.priority} onChange={(event) => setTaskForm({ ...taskForm, priority: event.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label><label>Duration (minutes)<input type="number" min="15" max="480" step="15" value={taskForm.estimatedMinutes} onChange={(event) => setTaskForm({ ...taskForm, estimatedMinutes: event.target.value })} /></label></div>
            {taskMessage && <p className="inline-message" role="status">{taskMessage}</p>}
            <div className="inline-actions"><button className="teal-button" type="submit" disabled={loading}>{editingTaskId ? "Save Changes" : "Add Task"}</button>{editingTaskId && <button type="button" className="quiet-button" onClick={() => { setEditingTaskId(""); setTaskForm(emptyTask(subjects[0]?.id ?? "")); setTaskMessage(""); }}>Cancel</button>}</div>
          </form>
        </section>

        <section className="panel form-panel exam-form-panel">
          <h2>{editingExamId ? "Edit Exam" : "Add Exam"}</h2>
          <form onSubmit={submitExam}>
            <label>Exam name<input id="exam-title" value={examForm.title} onChange={(event) => setExamForm({ ...examForm, title: event.target.value })} placeholder="e.g. DBMS Midterm" maxLength={120} /></label>
            <label>Subject<select value={examForm.subjectId} onChange={(event) => setExamForm({ ...examForm, subjectId: event.target.value })}><option value="">Choose subject</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label>
            <label>Exam date<input type="date" min={dateFromToday()} value={examForm.date} onChange={(event) => setExamForm({ ...examForm, date: event.target.value })} /></label>
            {examMessage && <p className="inline-message" role="status">{examMessage}</p>}
            <div className="inline-actions"><button className="primary-button" type="submit" disabled={loading}>{editingExamId ? "Save Changes" : "Save Exam"}</button>{editingExamId && <button type="button" className="quiet-button" onClick={() => { setEditingExamId(""); setExamForm(emptyExam(subjects[0]?.id ?? "")); setExamMessage(""); }}>Cancel</button>}</div>
          </form>
          {sortedExams.length > 0 && <div className="exam-management-list"><h3>Saved exams</h3>{sortedExams.map((exam) => <div className="exam-management-row" key={exam.id}><span><strong>{exam.title}</strong><small>{formatDate(exam.date)}</small></span><div className="inline-actions"><button type="button" className="quiet-button" onClick={() => startExamEdit(exam)}>Edit</button><button type="button" className="icon-danger" aria-label={`Delete ${exam.title}`} onClick={() => removeExam(exam)}>×</button></div></div>)}</div>}
        </section>
      </aside>
    </div>
  </>;
}
