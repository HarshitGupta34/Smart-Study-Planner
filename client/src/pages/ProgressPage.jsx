import { useMemo } from "react";
import { usePlanner } from "../context/usePlanner.js";
import StatCard from "../components/StatCard.jsx";
import { dateFromToday, weekdays } from "../data/demoData.js";
import { exportProgressCsv } from "../utils/exportProgress.js";

const toDate = (value) => new Date(`${value}T12:00:00`);
const colors = ["#f34360", "#39b5ee", "#ffbf27", "#31c99a", "#2863ef", "#ad75ec", "#16a6a2", "#fa8c54"];
const minutesFor = (session) => Number(session.actualMinutes ?? session.durationMinutes ?? 0);

export default function ProgressPage() {
  const { sessions, subjects, tasks } = usePlanner();
  const weeklyHours = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = dateFromToday(index - 6);
    const day = toDate(date).getDay();
    const label = weekdays[(day + 6) % 7].slice(0, 3);
    const minutes = sessions.filter((entry) => entry.date === date && entry.status === "completed").reduce((sum, entry) => sum + minutesFor(entry), 0);
    return { date, label, hours: minutes / 60 };
  }), [sessions]);

  const subjectHours = useMemo(() => subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    hours: sessions.filter((entry) => entry.subjectId === subject.id && entry.status === "completed" && entry.date >= dateFromToday(-6))
      .reduce((sum, entry) => sum + minutesFor(entry), 0) / 60,
  })).filter((entry) => entry.hours > 0).sort((a, b) => b.hours - a.hours), [sessions, subjects]);

  const totalHours = weeklyHours.reduce((sum, entry) => sum + entry.hours, 0);
  const maxHours = Math.max(1, ...weeklyHours.map((entry) => entry.hours));
  const subjectTotal = subjectHours.reduce((sum, entry) => sum + entry.hours, 0);
  const pieStops = subjectHours.map((entry, index) => {
    const from = subjectHours.slice(0, index).reduce((sum, previous) => sum + previous.hours, 0) / (subjectTotal || 1) * 360;
    const to = from + (subjectTotal ? entry.hours / subjectTotal * 360 : 0);
    return `${colors[index % colors.length]} ${from}deg ${to}deg`;
  }).join(", ");
  const completedTasks = tasks.filter((task) => task.status === "Completed");
  const onTimeCount = completedTasks.filter((task) => task.completedAt && String(task.completedAt).slice(0, 10) <= task.dueDate).length;
  const onTimePercent = completedTasks.length ? Math.round(onTimeCount / completedTasks.length * 100) : 0;
  const completedDates = new Set(sessions.filter((session) => session.status === "completed").map((session) => session.date));
  let streakDate = completedDates.has(dateFromToday()) ? dateFromToday() : dateFromToday(-1);
  let dayStreak = 0;
  while (completedDates.has(streakDate)) {
    dayStreak += 1;
    const previous = toDate(streakDate);
    previous.setDate(previous.getDate() - 1);
    streakDate = `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, "0")}-${String(previous.getDate()).padStart(2, "0")}`;
  }
  const bestDay = [...weeklyHours].sort((a, b) => b.hours - a.hours)[0];
  const exportData = () => exportProgressCsv({ weeklyHours, tasks, subjects });

  return <>
    <div className="page-heading"><div><h1>Progress Report</h1><p>Your productivity, visualised.</p></div><button type="button" className="primary-button" onClick={exportData}>Export CSV</button></div>
    <section className="stats-grid progress-stats">
      <StatCard tone="blue" value={`${totalHours.toFixed(1)} h`} label="Studied this week" />
      <StatCard tone="green" value={`${onTimePercent}%`} label="Tasks on time" />
      <StatCard tone="yellow" value={<><span aria-hidden="true">🔥 </span>{dayStreak}</>} label="Day streak" />
      <StatCard tone="pink" value={`${completedTasks.length} / ${tasks.length}`} label="Tasks completed" />
    </section>

    <section className="progress-chart-grid">
      <article className="panel chart-panel">
        <h2>Weekly Study Hours</h2>
        <div className="bar-chart" role="img" aria-label={`Weekly study hours: ${weeklyHours.map((entry) => `${entry.label} ${entry.hours.toFixed(1)} hours`).join(", ")}`}>
          {weeklyHours.map((entry, index) => <div className="bar-column" key={entry.date}>
            <strong>{entry.hours.toFixed(1)}h</strong>
            <span className="bar-track"><span className="bar-fill" style={{ height: `${Math.max(4, entry.hours / maxHours * 100)}%`, backgroundColor: colors[index % colors.length] }} /></span>
            <small>{entry.label}</small>
          </div>)}
        </div>
      </article>
      <article className="panel chart-panel subject-chart-panel">
        <h2>Subject-wise Time</h2>
        {subjectTotal ? <div className="pie-chart-layout">
          <div className="pie-chart" role="img" aria-label="Subject-wise study time" style={{ background: `conic-gradient(${pieStops})` }} />
          <ul className="pie-legend">{subjectHours.map((entry, index) => <li key={entry.id}><i style={{ backgroundColor: colors[index % colors.length] }} /><span>{entry.name}</span><strong>{Math.round(entry.hours / subjectTotal * 100)}%</strong></li>)}</ul>
        </div> : <div className="empty-state compact"><strong>No completed study time yet.</strong><span>Complete a scheduled study session to populate this chart.</span></div>}
      </article>
    </section>

    <aside className="insight-panel"><span aria-hidden="true">💡</span><p><strong>Insight:</strong> {bestDay?.hours ? `You studied most on ${weekdays[(toDate(bestDay.date).getDay() + 6) % 7]} this week (${bestDay.hours.toFixed(1)} hours). Keep that momentum going.` : "Complete a study session to discover your strongest study day."}</p></aside>
    <p className="demo-disclaimer">Progress is calculated from completed MySQL study sessions and tasks.</p>
  </>;
}
