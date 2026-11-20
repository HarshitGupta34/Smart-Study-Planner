import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDemoAuth } from "../context/useDemoAuth.js";
import { usePlanner } from "../context/usePlanner.js";
import StatCard from "../components/StatCard.jsx";
import { dateFromToday } from "../data/demoData.js";

const formatDate = (date) => new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "long" }).format(date);
const formatShortDate = (value) => new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(new Date(`${value}T12:00:00`));
const daysUntil = (value) => Math.max(0, Math.ceil((new Date(`${value}T12:00:00`) - new Date(`${dateFromToday()}T12:00:00`)) / 86400000));
const formatTime = (minute) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

export default function DashboardPage() {
  const [todayLabel] = useState(() => formatDate(new Date()));
  const navigate = useNavigate();
  const { user } = useDemoAuth();
  const { subjects, tasks, exams, generatedSchedule, demoMetrics, updateTask } = usePlanner();
  const today = dateFromToday();
  const todaySessions = generatedSchedule?.sessions.filter((session) => session.date === today).sort((a, b) => a.startMinute - b.startMinute) ?? [];
  const pendingTasks = tasks.filter((task) => task.status !== "Completed");
  const upcomingExams = exams.filter((exam) => exam.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  const todayMinutes = todaySessions.reduce((sum, session) => sum + session.durationMinutes, 0);
  const greetingName = user?.name?.split(" ")[0] || "there";

  return (
    <>
      <div className="page-heading dashboard-heading">
        <div><h1>Hey {greetingName}! 🔥</h1><p>{todayLabel} · Let’s make today count.</p></div>
        <button type="button" className="teal-button" onClick={() => navigate("/tasks-exams")}>＋ Add Task</button>
      </div>

      <section className="stats-grid" aria-label="Study summary">
        <StatCard tone="green" value={`${Math.floor(todayMinutes / 60)}h ${todayMinutes % 60}m`} label="Today's study plan" />
        <StatCard tone="yellow" value={pendingTasks.length} label="Pending tasks" />
        <StatCard tone="pink" value={upcomingExams.length} label="Upcoming exams" />
        <StatCard tone="blue" value={demoMetrics.priorCompletedTasks + tasks.filter((task) => task.status === "Completed").length} label="Tasks completed" />
      </section>

      <section className="dashboard-top-grid">
        <article className="panel schedule-preview">
          <h2><span aria-hidden="true">📅</span> Today&apos;s Study Schedule</h2>
          {todaySessions.length ? <div className="schedule-list">
            {todaySessions.slice(0, 5).map((session, index) => {
              const subject = subjects.find((entry) => entry.id === session.subjectId);
              return <div className="schedule-row" key={session.id}>
                <time>{formatTime(session.startMinute)}</time><span className={`schedule-marker pastel-${index % 4}`} />
                <strong>{subject?.name ?? "Study session"} · {session.title}</strong>
                <span className="duration-pill">{session.durationMinutes >= 60 ? `${session.durationMinutes / 60}h${session.durationMinutes % 60 ? ` ${session.durationMinutes % 60}m` : ""}` : `${session.durationMinutes}m`}</span>
              </div>;
            })}
          </div> : <div className="empty-state"><strong>A little breathing room.</strong><span>No sessions are planned for today. Generate a schedule to fill your available study hours.</span><button className="link-button" type="button" onClick={() => navigate("/schedule")}>Open schedule →</button></div>}
          {todaySessions.length > 0 && <button className="panel-link" type="button" onClick={() => navigate("/schedule")}>View weekly schedule →</button>}
        </article>

        <article className="panel exams-preview">
          <h2><span aria-hidden="true">⏳</span> Upcoming Exams</h2>
          {upcomingExams.length ? <div className="exam-list">{upcomingExams.map((exam) => {
            const subject = subjects.find((entry) => entry.id === exam.subjectId);
            const remaining = daysUntil(exam.date);
            return <div className="exam-row" key={exam.id}>
              <span className="exam-date"><strong>{formatShortDate(exam.date).split(" ")[0]}</strong><small>{formatShortDate(exam.date).split(" ")[1]}</small></span>
              <strong className="exam-subject">{exam.title || subject?.name}</strong>
              <span className="days-pill">{remaining === 0 ? "Today" : `${remaining} days`}</span>
            </div>;
          })}</div> : <p className="empty-copy">No upcoming exams. Add one when you know the date.</p>}
          <button className="panel-link" type="button" onClick={() => navigate("/tasks-exams")}>View all exams →</button>
        </article>
      </section>

      <article className="panel pending-panel">
        <div className="panel-title-row"><h2><span aria-hidden="true">✅</span> Pending Tasks</h2><button className="panel-link" type="button" onClick={() => navigate("/tasks-exams")}>See all →</button></div>
        {pendingTasks.length ? <div className="pending-grid">{pendingTasks.slice(0, 6).map((task) => <label className="pending-item" key={task.id}>
          <input type="checkbox" checked={task.status === "Completed"} onChange={(event) => updateTask(task.id, { status: event.target.checked ? "Completed" : "Pending" })} />
          <span className="pending-copy"><strong className={task.status === "Completed" ? "task-done" : ""}>{task.title}</strong><small>Due {task.dueDate === today ? "Today" : formatShortDate(task.dueDate)}</small></span>
          <span className={`priority-pill priority-${task.priority.toLowerCase()}`}>{task.priority}</span>
        </label>)}</div> : <div className="empty-state compact"><strong>All caught up!</strong><span>You have no pending tasks.</span></div>}
      </article>
      <p className="demo-disclaimer">Demo planner · Your changes are saved in this browser only.</p>
    </>
  );
}
