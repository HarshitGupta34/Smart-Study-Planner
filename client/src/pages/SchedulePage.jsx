import { useMemo, useState } from "react";
import { usePlanner } from "../context/usePlanner.js";
import { dateFromToday, weekdays } from "../data/demoData.js";

const subjectColors = ["session-blue", "session-yellow", "session-pink", "session-green"];
const toDate = (value) => new Date(`${value}T12:00:00`);
const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const timeLabel = (minute) => `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const durationLabel = (minutes) => `${Number.isInteger(minutes / 60) ? `${minutes / 60}h` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`}`;

export default function SchedulePage() {
  const { availability, updateAvailability, generatedSchedule, subjects, sessions, createSchedule, updateSessionStatus, rescheduleMissedSessions, loading } = usePlanner();
  const [notice, setNotice] = useState("");
  const [generating, setGenerating] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const weekDates = useMemo(() => {
    const today = toDate(dateFromToday());
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    return weekdays.map((label, day) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + day);
      return { day, label: label.slice(0, 3), date: dateKey(date), number: date.getDate(), isToday: dateKey(date) === dateFromToday() };
    });
  }, []);

  const scheduled = generatedSchedule?.sessions ?? [];
  const manualHistory = useMemo(() => {
    const mondayDate = weekDates[0]?.date;
    const sundayDate = weekDates[6]?.date;
    return sessions.filter((session) => session.source === "manual" && session.date >= mondayDate && session.date <= sundayDate);
  }, [weekDates, sessions]);

  const sessionsForDate = (date) => [
    ...manualHistory.filter((session) => session.date === date),
    ...scheduled.filter((session) => session.date === date),
  ].sort((a, b) => a.startMinute - b.startMinute);

  const generate = async () => {
    setGenerating(true); setNotice("");
    try {
      const result = await createSchedule();
      const unscheduledCount = result.unscheduled.length;
      setNotice(unscheduledCount
        ? `${unscheduledCount} task${unscheduledCount === 1 ? "" : "s"} could not fit in this week's available hours.`
        : `Schedule saved to MySQL for ${result.sessions.length} study session${result.sessions.length === 1 ? "" : "s"}.`);
    } catch (requestError) {
      setNotice(`Schedule was not saved: ${requestError.message}`);
    } finally { setGenerating(false); }
  };

  const reschedule = async () => {
    setRescheduling(true); setNotice("");
    try {
      const result = await rescheduleMissedSessions();
      if (!result.missedCount) setNotice("No missed sessions to reschedule.");
      else if (!result.rescheduledCount) setNotice("No available study hours could fit the missed sessions.");
      else if (result.unscheduledMinutes) setNotice(`Rescheduled ${result.rescheduledCount} missed session${result.rescheduledCount === 1 ? "" : "s"}; ${result.unscheduledMinutes} minutes still need a study slot.`);
      else setNotice(`Rescheduled ${result.rescheduledCount} missed session${result.rescheduledCount === 1 ? "" : "s"} into upcoming slots.`);
    } catch (requestError) {
      setNotice(`Missed sessions were not rescheduled: ${requestError.message}`);
    } finally { setRescheduling(false); }
  };

  const changeStatus = async (session, status) => {
    setNotice("");
    try {
      await updateSessionStatus(session.id, status);
      setNotice(status === "completed" ? "Study session marked complete." : "Study session marked missed.");
    } catch (requestError) {
      setNotice(`Session status was not updated: ${requestError.message}`);
    }
  };

  const weekLabel = `${new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(toDate(weekDates[0]?.date ?? dateFromToday()))} – ${new Intl.DateTimeFormat("en", { day: "numeric", month: "short" }).format(toDate(weekDates[6]?.date ?? dateFromToday()))}`;

  return <>
    <div className="page-heading"><div><h1>Your Study Schedule</h1><p>Week of {weekLabel} · generated from priority, deadlines and free hours</p></div><div className="schedule-header-actions"><button type="button" className="quiet-button" onClick={reschedule} disabled={loading || rescheduling}>Reschedule Missed</button><button type="button" className="primary-button" onClick={generate} disabled={loading || generating}>Generate Schedule</button></div></div>
    {notice && <p className="schedule-notice" role="status">{notice}</p>}
    <div className="schedule-page-layout">
      <aside className="schedule-side-column">
        <section className="panel availability-panel">
          <h2>Available Study Hours</h2>
          <div className="availability-list">{availability.map((slot) => <label className="availability-row" key={slot.day}>
            <span>{weekdays[slot.day].slice(0, 3)}</span>
            <input aria-label={`${weekdays[slot.day]} available hours`} type="range" min="0" max="6" step="0.25" value={slot.hours} disabled={loading} onChange={(event) => updateAvailability(slot.day, Number(event.target.value))} />
            <strong>{Number(slot.hours).toLocaleString(undefined, { maximumFractionDigits: 2 })}h</strong>
          </label>)}</div>
          <p className="form-footnote">Adjust your study time, then generate a fresh plan.</p>
        </section>
        <section className="panel rules-panel">
          <h2>Rules applied</h2>
          <ul>{(generatedSchedule?.appliedRules ?? []).map((rule) => <li key={rule}><span>✓</span>{rule}</li>)}</ul>
        </section>
        {!!generatedSchedule?.unscheduled.length && <section className="panel unscheduled-panel"><h2>Needs more time</h2>{generatedSchedule.unscheduled.map((task) => <p key={task.taskId}><strong>{task.title}</strong><span>{task.remainingMinutes} min still unscheduled</span></p>)}</section>}
      </aside>

      <section className="panel week-panel" aria-label="Weekly timetable">
        <div className="week-grid">{weekDates.map((day) => <section className="week-day" key={day.date}>
          <h2 className={day.isToday ? "today-column" : ""}><span>{day.label}</span><small>{day.number}</small></h2>
          <div className="day-session-list">{sessionsForDate(day.date).map((session) => {
            const subject = subjects.find((entry) => entry.id === session.subjectId);
            const colorIndex = Math.max(0, subjects.findIndex((entry) => entry.id === session.subjectId));
            return <article className={`session-card ${subjectColors[colorIndex % subjectColors.length]}${session.status === "completed" ? " session-complete" : ""}`} key={session.id}>
              <strong>{subject?.name ?? "Study"}</strong><span>{session.title}</span><small>{timeLabel(Number(session.startMinute))} · {durationLabel(Number(session.durationMinutes))}</small>
              <span className={`session-status status-${session.status}`}>{session.status === "completed" ? "Completed" : session.status === "cancelled" ? "Missed / Cancelled" : "Planned"}</span>
              {session.status === "planned" && <div className="session-actions"><button type="button" className="session-done-button" disabled={loading} onClick={() => changeStatus(session, "completed")}>Mark Complete</button><button type="button" className="session-skip-button" disabled={loading} onClick={() => changeStatus(session, "cancelled")}>Skip / Miss</button></div>}
            </article>;
          })}
          {!sessionsForDate(day.date).length && <div className="day-empty">{availability[day.day]?.hours > 0 ? "Open study time" : "Rest day"}</div>}
          </div>
        </section>)}</div>
      </section>
    </div>
  </>;
}
