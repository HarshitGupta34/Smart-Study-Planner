import { weekdays } from "../data/demoData.js";

const PRIORITY_WEIGHT = { High: 0, Medium: 1, Low: 2 };
const DAY_START_MINUTE = 9 * 60;
const BREAK_MINUTES = 15;
const MAX_SESSION_MINUTES = 90;
const dateString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export function generateSchedule(tasks, availability, subjects, completedSessions = []) {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const startOfWeek = new Date(today);
  const mondayOffset = (today.getDay() + 6) % 7;
  startOfWeek.setDate(today.getDate() - mondayOffset);

  const availableByDay = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(startOfWeek);
    day.setDate(startOfWeek.getDate() + index);
    const configured = availability.find((slot) => slot.day === index)?.hours ?? 0;
    const isPast = dateString(day) < dateString(today);
    return { day: index, date: dateString(day), freeMinutes: isPast ? 0 : Math.max(0, Math.round(Number(configured) * 60)), cursor: DAY_START_MINUTE };
  });

  const completedMinutesByTask = new Map();
  for (const session of completedSessions) {
    if (session.status !== "completed" || !session.taskId) continue;
    completedMinutesByTask.set(session.taskId, (completedMinutesByTask.get(session.taskId) ?? 0) + Number(session.actualMinutes ?? session.durationMinutes ?? 0));
  }

  const pending = tasks
    .filter((task) => task.status !== "Completed")
    .map((task) => ({ ...task, remaining: Math.max(0, Math.max(15, Number(task.estimatedMinutes) || 45) - (completedMinutesByTask.get(task.id) ?? 0)) }))
    .filter((task) => task.remaining > 0)
    .sort((a, b) => {
      const priorityDifference = (PRIORITY_WEIGHT[a.priority] ?? 3) - (PRIORITY_WEIGHT[b.priority] ?? 3);
      if (priorityDifference !== 0) return priorityDifference;
      if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      return a.title.localeCompare(b.title);
    });

  const sessions = [];
  const unscheduled = [];

  for (const task of pending) {
    for (const slot of availableByDay) {
      if (task.remaining <= 0) break;
      if (slot.freeMinutes <= 0) continue;

      const durationMinutes = Math.min(task.remaining, slot.freeMinutes, MAX_SESSION_MINUTES);
      sessions.push({
        id: `${task.id}-${slot.day}-${sessions.length}`,
        taskId: task.id,
        subjectId: task.subjectId,
        title: task.title,
        date: slot.date,
        day: slot.day,
        startMinute: slot.cursor,
        durationMinutes,
        status: "planned",
      });
      task.remaining -= durationMinutes;
      slot.freeMinutes -= durationMinutes;
      slot.cursor += durationMinutes + BREAK_MINUTES;
    }
    if (task.remaining > 0) unscheduled.push({ taskId: task.id, title: task.title, remainingMinutes: task.remaining });
  }

  return {
    generatedAt: new Date().toISOString(),
    sessions,
    unscheduled,
    appliedRules: ["Higher priority first", "Nearest deadline breaks ties", "Estimated duration is split into up to 90-minute sessions", "Only configured available hours are used", "15-minute breaks are left between sessions"],
    weekdays,
    subjects,
  };
}
