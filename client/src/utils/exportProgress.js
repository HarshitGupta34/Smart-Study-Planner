const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export function exportProgressCsv({ weeklyHours, tasks, subjects }) {
  const rows = [
    ["Smart Study Planner — Progress Report"],
    [],
    ["Day", "Study hours"],
    ...weeklyHours.map((entry) => [entry.label, entry.hours.toFixed(1)]),
    [],
    ["Task", "Subject", "Deadline", "Priority", "Status"],
    ...tasks.map((task) => [task.title, subjects.find((subject) => subject.id === task.subjectId)?.name ?? "Unassigned", task.dueDate, task.priority, task.status]),
  ];
  const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "smart-study-progress.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}
